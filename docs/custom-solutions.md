# Custom solutions

The register of good examples that are custom solutions, and of the good
examples that were looked at and are not.

## The rule

A technique does not invent a mechanism or a solution. Flutter's own widget
for a pattern is the source material; where it falls short, that is recorded
as a Flutter limitation in [flutter-limitations.md](flutter-limitations.md).

Work already merged built some good examples by hand all the same. The
owner decided on 2026-11-21 to keep them, flagged: each carries this label,
in the app, in the Widgetbook, and in its technique doc and spec.

> Custom solution: not vetted by a real-world example. It is tested here in isolation, with screen-reader transcripts, but has not been built into a real app and tested in a user journey. Do not treat it as a vetted technique.

They are backed by this repository's tests and screen-reader transcripts,
which is a good start. Until one is built into a real app and tested in a
user journey, it cannot be called a vetted technique. A hand-built solution
kept from now on is flagged in the same way and entered here.

## How each example was judged

- **Custom**: the example assembles by hand a control or a mechanism that a
  Flutter widget for the pattern would otherwise provide, or that no Flutter
  widget provides: its own role, state, focus, activation, keys, overlay, or
  announcement, from `Semantics`, `FocusableActionDetector`,
  `GestureDetector`, `Actions`, `Shortcuts`, and the like, or a workaround of
  the project's own design for a limitation. A Material or Cupertino widget
  wrapped in such machinery counts, even where the machinery only adds one
  key: an `Actions` that makes Enter work on a `CupertinoButton` on the web
  ([FL-002](flutter-limitations.md#fl-002)) is a workaround of the project's own.
- **Not custom**: a Flutter widget used through its own documented
  parameters, or a documented accessibility property applied the way its
  API documentation describes, where nothing is built. A name, a hint, or an
  exclusion given with `Semantics(label:)`, `Semantics(hint:)`,
  `semanticsLabel`, or `ExcludeSemantics` is in this group, also where it
  fills a gap such as a Cupertino field's missing label ([FL-016](flutter-limitations.md#fl-016)): the
  widget keeps its own role and behaviour, and only text is added.
- **Borderline**: listed with the reasoning, and not flagged until it is
  decided.

`TestId` (`lib/catalog/test_id.dart`), which every example uses so that the
tests can find it, is not counted, except in S22, where it is the subject.

"Source in the spec" gives the requirements the example meets and the
sources they come from, from section 4 of the technique's spec. For a
custom solution these say what has to be achieved; how it is built is the
project's own, from the Flutter API documentation, which is why it is
flagged.

Every technique's spec has a "Custom solutions" section with its table from
here when one of its examples is flagged, and its doc says so near the top.
`test/docs/custom_solutions_test.dart` checks that this register, the
catalog (`customSolution` on `TechniqueExample.good`), the docs, and the
specs agree, and that every good example is in this register, so that no
example is added without a decision.

## Summary

| Technique | Good examples | Custom | Borderline | Not custom |
| --- | --- | --- | --- | --- |
| [C01 Button](#c01-button) | 6 | 2 | 0 | 4 |
| [C02 Toggle button](#c02-toggle-button) | 4 | 3 | 0 | 1 |
| [C03 Stand-alone link](#c03-stand-alone-link) | 4 | 4 | 0 | 0 |
| [C04 Links inline with text](#c04-links-inline-with-text) | 3 | 3 | 0 | 0 |
| [C05 Accordion](#c05-accordion) | 3 | 3 | 0 | 0 |
| [C06 Disclosure](#c06-disclosure) | 1 | 0 | 0 | 1 |
| [C07 Tabs](#c07-tabs) | 2 | 0 | 0 | 2 |
| [C08 Modal dialog](#c08-modal-dialog) | 1 | 0 | 0 | 1 |
| [C09 Alert and confirmation dialog](#c09-alert-and-confirmation-dialog) | 1 | 0 | 0 | 1 |
| [C10 Bottom sheet](#c10-bottom-sheet) | 2 | 2 | 0 | 0 |
| [C11 Popover](#c11-popover) | 2 | 2 | 0 | 0 |
| [C12 Tooltip](#c12-tooltip) | 3 | 1 | 0 | 2 |
| [C13 Snackbar and transient messages](#c13-snackbar-and-transient-messages) | 3 | 0 | 0 | 3 |
| [C14 Menu and menu button](#c14-menu-and-menu-button) | 3 | 0 | 0 | 3 |
| [C16 Toolbar](#c16-toolbar) | 2 | 1 | 0 | 1 |
| [C17 Carousel](#c17-carousel) | 2 | 0 | 0 | 2 |
| [C18 Card](#c18-card) | 3 | 0 | 0 | 3 |
| [C19 Data table](#c19-data-table) | 4 | 0 | 4 | 0 |
| [C26 Progress indicator](#c26-progress-indicator) | 1 | 0 | 0 | 1 |
| [C27 Charts](#c27-charts) | 2 | 0 | 0 | 2 |
| [F01 Text fields and labels](#f01-text-fields-and-labels) | 3 | 0 | 0 | 3 |
| [F02 Input instructions](#f02-input-instructions) | 3 | 0 | 0 | 3 |
| [F03 Keyboard types](#f03-keyboard-types) | 4 | 0 | 0 | 4 |
| [F04 Autofill and input purpose](#f04-autofill-and-input-purpose) | 4 | 0 | 0 | 4 |
| [F05 Redundant entry](#f05-redundant-entry) | 3 | 0 | 0 | 3 |
| [F06 Error identification and announcement](#f06-error-identification-and-announcement) | 2 | 2 | 0 | 0 |
| [F07 Checkbox](#f07-checkbox) | 5 | 1 | 2 | 2 |
| [F08 Radio group](#f08-radio-group) | 4 | 0 | 2 | 2 |
| [F09 Switch](#f09-switch) | 4 | 1 | 1 | 2 |
| [F10 Slider](#f10-slider) | 4 | 4 | 0 | 0 |
| [F11 Multi-thumb (range) slider](#f11-multi-thumb-range-slider) | 1 | 0 | 0 | 1 |
| [F12 Stepper / spinbutton](#f12-stepper--spinbutton) | 3 | 0 | 0 | 3 |
| [F13 Select, picker, and listbox](#f13-select-picker-and-listbox) | 3 | 0 | 1 | 2 |
| [F14 Multi-selection list](#f14-multi-selection-list) | 1 | 0 | 0 | 1 |
| [F15 Combobox and autocomplete](#f15-combobox-and-autocomplete) | 2 | 0 | 0 | 2 |
| [F16 Date and time pickers](#f16-date-and-time-pickers) | 2 | 0 | 0 | 2 |
| [F17 Segmented control](#f17-segmented-control) | 3 | 0 | 0 | 3 |
| [F18 Rating control](#f18-rating-control) | 2 | 0 | 0 | 2 |
| [I01 Focusable and clickable controls](#i01-focusable-and-clickable-controls) | 3 | 2 | 0 | 1 |
| [I02 Keyboard focus order](#i02-keyboard-focus-order) | 3 | 0 | 2 | 1 |
| [I03 Focus management](#i03-focus-management) | 3 | 3 | 0 | 0 |
| [I04 Keyboard actions and shortcuts](#i04-keyboard-actions-and-shortcuts) | 3 | 3 | 0 | 0 |
| [I07 Adjustable (increase / decrease)](#i07-adjustable-increase--decrease) | 2 | 0 | 0 | 2 |
| [I08 Dismiss and escape](#i08-dismiss-and-escape) | 3 | 1 | 0 | 2 |
| [I12 Announcements and live regions](#i12-announcements-and-live-regions) | 3 | 0 | 0 | 3 |
| [I13 Drag and drop alternatives](#i13-drag-and-drop-alternatives) | 3 | 0 | 2 | 1 |
| [I14 Scrolling regions](#i14-scrolling-regions) | 4 | 0 | 2 | 2 |
| [I15 Navigation structure](#i15-navigation-structure) | 1 | 0 | 0 | 1 |
| [I16 Breadcrumb](#i16-breadcrumb) | 2 | 0 | 0 | 2 |
| [S01 Accessible names](#s01-accessible-names) | 4 | 0 | 2 | 2 |
| [S02 Informative images](#s02-informative-images) | 4 | 0 | 0 | 4 |
| [S03 Decorative images](#s03-decorative-images) | 5 | 0 | 0 | 5 |
| [S04 Functional images](#s04-functional-images) | 6 | 3 | 0 | 3 |
| [S05 Headings](#s05-headings) | 2 | 0 | 0 | 2 |
| [S06 Screen and page titles](#s06-screen-and-page-titles) | 2 | 0 | 0 | 2 |
| [S08 List semantics](#s08-list-semantics) | 4 | 0 | 0 | 4 |
| [S09 Content grouping](#s09-content-grouping) | 4 | 0 | 1 | 3 |
| [S10 Content group replacement](#s10-content-group-replacement) | 3 | 0 | 0 | 3 |
| [S11 Reading and traversal order](#s11-reading-and-traversal-order) | 2 | 0 | 0 | 2 |
| [S12 Hiding content from AT](#s12-hiding-content-from-at) | 3 | 0 | 0 | 3 |
| [S13 Roles and traits](#s13-roles-and-traits) | 5 | 4 | 0 | 1 |
| [S14 Values and state descriptions](#s14-values-and-state-descriptions) | 4 | 2 | 1 | 1 |
| [S15 Hints](#s15-hints) | 5 | 2 | 0 | 3 |
| [S16 Language of page and parts](#s16-language-of-page-and-parts) | 3 | 0 | 0 | 3 |
| [S17 Text direction and RTL layout](#s17-text-direction-and-rtl-layout) | 2 | 0 | 0 | 2 |
| [S22 Semantics identifiers for testing](#s22-semantics-identifiers-for-testing) | 4 | 2 | 2 | 0 |
| [V01 Colour contrast](#v01-colour-contrast) | 4 | 0 | 0 | 4 |
| [V02 High contrast preference](#v02-high-contrast-preference) | 2 | 0 | 1 | 1 |
| [V03 Dark and light themes](#v03-dark-and-light-themes) | 4 | 0 | 0 | 4 |
| [V05 Text scaling](#v05-text-scaling) | 3 | 0 | 0 | 3 |
| [V06 Reflow and adaptive layout](#v06-reflow-and-adaptive-layout) | 5 | 0 | 0 | 5 |
| [V07 Device orientation](#v07-device-orientation) | 1 | 0 | 0 | 1 |
| [V09 Reduced motion and animation control](#v09-reduced-motion-and-animation-control) | 2 | 0 | 0 | 2 |
| [V12 Detecting accessibility settings](#v12-detecting-accessibility-settings) | 2 | 0 | 0 | 2 |
| [V13 Minimum touch target size](#v13-minimum-touch-target-size) | 4 | 3 | 0 | 1 |
| [V14 Focus indicators](#v14-focus-indicators) | 4 | 2 | 0 | 2 |
| All | 228 | 56 | 23 | 149 |

## C01 Button

Flagged: `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-text` | Nothing: `FilledButton`, `OutlinedButton`, and `TextButton` with a text child | Those buttons | none | R1, R7, R8: iOS Buttons, APG Button, MDN <button> | not custom |
| `good-icon` | Nothing: `IconButton(tooltip:)` | `IconButton` | none | R5: Android Compose Interactive Control Labels | not custom |
| `good-disabled` | Nothing: `onPressed: null` | The Material buttons | none | R4: iOS Buttons, APG Button | not custom |
| `good-unique-names` | Nothing: `Text(semanticsLabel:)` on each button, and `Semantics(container: true)` to keep each row's text a node of its own | `TextButton` | none | R2: iOS Buttons | not custom |
| `good-cupertino` | An `Actions` for `ButtonActivateIntent` round the `CupertinoButton`, so that Enter works on the web; `Semantics(enabled: false)` round the disabled one | `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)); the disabled state ([FL-001](flutter-limitations.md#fl-001)) | R1, R4, R7: iOS Buttons, APG Button | custom |
| `good-custom` | A button drawn by hand: role, state, and tap from `Semantics(button: true, enabled:, onTap:)`; focus, Enter, and Space from `FocusableActionDetector`; a focus ring of its own | None for a drawn control; the Material and Cupertino buttons are the framework's | none | R6, R7: Android View Focusable, Clickable Controls, APG Button | custom |

## C02 Toggle button

Flagged: `good-icon-button`, `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-icon-button` | The pressed state: `Semantics(toggled:)` round an `IconButton`, merged onto its node with `MergeSemantics`, in place of `isSelected`; the pressed look drawn with `style` | `IconButton(isSelected:)` | No pressed state ([FL-200](flutter-limitations.md#fl-200)); `isSelected` says nothing while off ([FL-201](flutter-limitations.md#fl-201)); the state stays off the button's node ([FL-040](flutter-limitations.md#fl-040)) | R1, R3, R4, R5: APG Button, MDN aria-pressed, iOS Buttons | custom |
| `good-toggle-buttons` | Nothing: `ToggleButtons(isSelected:)`, each icon with a `semanticLabel` | `ToggleButtons` | None filled (TalkBack says no state while off, [FL-045](flutter-limitations.md#fl-045), is left as it is) | R1, R3, R4, R5: APG Button, MDN aria-pressed, iOS Buttons | not custom |
| `good-cupertino` | `Semantics(toggled:, enabled: true)` round a `CupertinoButton`, an `Actions` for Enter on the web, and the colours of the on state | None: Cupertino has no toggle button; `CupertinoButton` is the closest | No pressed state ([FL-200](flutter-limitations.md#fl-200)); no enabled state ([FL-001](flutter-limitations.md#fl-001), [FL-033](flutter-limitations.md#fl-033)); Enter on the web ([FL-002](flutter-limitations.md#fl-002)); text colour in dark mode ([FL-202](flutter-limitations.md#fl-202)) | R1, R3, R4, R5: APG Button, MDN aria-pressed, iOS Buttons | custom |
| `good-custom` | A toggle button drawn by hand: `Semantics(button: true, toggled:, enabled: true, label:, onTap:)`; Space and Enter from `FocusableActionDetector`; a focus ring of its own | None for a drawn control | No pressed state ([FL-200](flutter-limitations.md#fl-200)); dimmed without `enabled` ([FL-033](flutter-limitations.md#fl-033)) | R1, R3, R4, R5: APG Button, MDN aria-pressed, iOS Buttons | custom |

## C03 Stand-alone link

Flagged: `good-material`, `good-cupertino`, `good-custom`, `good-image-link`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | A link: `Semantics(link: true, linkUrl:, onTapHint:)` round an `InkWell`; `BrowserKeys` (a `Shortcuts` with `DoNothingAndStopPropagationIntent`), so that the browser follows it on the web; a focus ring of its own | None: Flutter has no link widget ([FL-221](flutter-limitations.md#fl-221)) | No link widget ([FL-221](flutter-limitations.md#fl-221)); a link needs `linkUrl` ([FL-032](flutter-limitations.md#fl-032)); no role on Android ([FL-220](flutter-limitations.md#fl-220)); the browser follows it as well as the app ([FL-013](flutter-limitations.md#fl-013)); a faint focus tint ([FL-430](flutter-limitations.md#fl-430)) | R1, R2, R4, R5, R7: iOS Links, Android Compose Stand-alone Links, MDN a, WCAG failure F84, APG Link | custom |
| `good-cupertino` | `KeyboardLink` round a `CupertinoListTile`: `FocusableActionDetector` for focus, Enter, and Space off the web; a focus ring; `Semantics(link: true, linkUrl:, onTapHint:)` | None: Flutter has no link widget ([FL-221](flutter-limitations.md#fl-221)) | No link widget ([FL-221](flutter-limitations.md#fl-221)); the tile takes no focus ([FL-400](flutter-limitations.md#fl-400)); no role on Android ([FL-220](flutter-limitations.md#fl-220)); [FL-013](flutter-limitations.md#fl-013) | R1, R2, R3, R4, R5, R7: iOS Links, Android Compose Stand-alone Links, MDN a, WCAG failure F84, APG Link | custom |
| `good-custom` | `KeyboardLink` round a `GestureDetector` | None: Flutter has no link widget ([FL-221](flutter-limitations.md#fl-221)) | No link widget ([FL-221](flutter-limitations.md#fl-221)); no role on Android ([FL-220](flutter-limitations.md#fl-220)); [FL-013](flutter-limitations.md#fl-013) | R1, R2, R4, R5, R7: iOS Links, Android Compose Stand-alone Links, MDN a, WCAG failure F84, APG Link | custom |
| `good-image-link` | The link of `good-material`, round a picture: `Semantics(label:)` on the link, `Image(excludeFromSemantics: true)` | None: Flutter has no link widget ([FL-221](flutter-limitations.md#fl-221)) | No link widget ([FL-221](flutter-limitations.md#fl-221)); a label on an image in a control does not name it ([FL-030](flutter-limitations.md#fl-030)) | R2, R6: APG Link, MDN a, WCAG failure F89 | custom |

## C04 Links inline with text

Flagged: `good-material`, `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | `MaterialInlineLink`: `Semantics(link: true, linkUrl:, onTapHint:)` round an `InkWell` in a `WidgetSpan`; C03's `BrowserKeys`; a focus ring; a sort key and an identifier that keep it in its sentence | A `TextSpan` with a tap recognizer, which takes no keyboard focus ([FL-240](flutter-limitations.md#fl-240)); no link widget ([FL-221](flutter-limitations.md#fl-221)) | [FL-240](flutter-limitations.md#fl-240); [FL-413](flutter-limitations.md#fl-413) (read after its sentence); [FL-241](flutter-limitations.md#fl-241) (scaled twice); [FL-013](flutter-limitations.md#fl-013); [FL-221](flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |
| `good-cupertino` | `KeyboardInlineLink`: `FocusableActionDetector` round `Semantics(link: true, linkUrl:, onTapHint:)` and a `GestureDetector` in a `WidgetSpan`; the high-contrast `systemBlue` | As `good-material`; Cupertino has no link widget either | [FL-240](flutter-limitations.md#fl-240); [FL-413](flutter-limitations.md#fl-413); [FL-241](flutter-limitations.md#fl-241); [FL-242](flutter-limitations.md#fl-242) (link colour under 4.5:1); [FL-221](flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |
| `good-custom` | `KeyboardInlineLink` in the theme's primary colour | As `good-material` | [FL-240](flutter-limitations.md#fl-240); [FL-413](flutter-limitations.md#fl-413); [FL-241](flutter-limitations.md#fl-241); [FL-221](flutter-limitations.md#fl-221) | R1, R2, R3, R4, R5, R6, R7: APG Link, MDN a, iOS Links, G53, Android Compose, F73, G183, C03 R7 | custom |

## C05 Accordion

Flagged: `good-material`, `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | The accordion's state, with each panel built only while open; `HeaderSemantics` (`Semantics(button: true, expanded:)`, a heading, an iOS value, a tap hint, the expand and collapse actions, and `controlsNodes` while open) round a `ListTile`; a focus ring of its own | `ExpansionTile` | No expanded state and, on Android and iOS, no button role ([FL-264](flutter-limitations.md#fl-264)); no state on iOS ([FL-260](flutter-limitations.md#fl-260)); a heading that is a button on the web ([FL-262](flutter-limitations.md#fl-262)); `aria-controls` ([FL-266](flutter-limitations.md#fl-266)); a faint focus tint ([FL-430](flutter-limitations.md#fl-430)) | R1 to R8: APG Accordion, iOS Accordions, Android View Accordion Controls, Android Compose Accordion Controls | custom |
| `good-cupertino` | As `good-material`, round a `CupertinoListTile` given focus, Enter, and Space by `FocusableActionDetector`; its title in a `DefaultTextStyle` of its own, so that it wraps | `CupertinoExpansionTile` | No keyboard focus, no button role, and no state ([FL-265](flutter-limitations.md#fl-265), [FL-400](flutter-limitations.md#fl-400)); as `good-material` for [FL-260](flutter-limitations.md#fl-260), [FL-262](flutter-limitations.md#fl-262), and [FL-266](flutter-limitations.md#fl-266) | R1 to R8: APG Accordion, iOS Accordions, Android View Accordion Controls, Android Compose Accordion Controls | custom |
| `good-custom` | As `good-material`, round a header from the widgets layer: a `GestureDetector`, and focus, Enter, and Space from `FocusableActionDetector` | None for a drawn control; the SDK's accordions are `ExpansionTile`, `CupertinoExpansionTile`, and `ExpansionPanelList` ([FL-267](flutter-limitations.md#fl-267)) | As `good-material` for [FL-260](flutter-limitations.md#fl-260), [FL-262](flutter-limitations.md#fl-262), and [FL-266](flutter-limitations.md#fl-266) | R1 to R8: APG Accordion, iOS Accordions, Android View Accordion Controls, Android Compose Accordion Controls | custom |

## C06 Disclosure

Flagged: none.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `ExpansionTile(internalAddSemanticForOnTap: true)`, a documented parameter its documentation calls "a temporary flag", with a `Text` title and its own panel | `ExpansionTile` | The button role on Android and iOS ([FL-264](flutter-limitations.md#fl-264)), filled with the widget's own parameter; the missing expanded state is not filled, and is a limitation on all three platforms | R1, R2, R3, R4: APG Disclosure, MDN `summary`, Flutter's ExpansionTile documentation, 4.1.2 | not custom |

## C07 Tabs

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `TabBar` and a `TabBarView`, each page in `Semantics(label:, explicitChildNodes: true)`, the visible label and the bar in `Semantics(container: true)`, which the label names | `TabBar`, `TabBarView` | none filled: the roles off the web ([FL-850](flutter-limitations.md#fl-850)), the tab list's own name ([FL-851](flutter-limitations.md#fl-851)), the keyboard ([FL-852](flutter-limitations.md#fl-852)) and the tie between tab and panel ([FL-853](flutter-limitations.md#fl-853)) are left as limitations | R1 to R9: Android Compose Tab Rows, iOS Tabs, APG Tabs, Flutter's TabBar documentation, 4.1.2, 1.3.1 | not custom |
| `good-scrollable-icons` | Nothing: the same with five `Tab(icon:)`s, each named by `Icon(semanticLabel:)`; the `Badge`'s drawn count is left out and the name gives it in words | `TabBar`, `TabBarView`, `Badge` | none filled, as `good-material` | R1 to R9, as `good-material` | not custom |

## C08 Modal dialog

Flagged: none.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `showDialog` with a Material `Dialog`; the title given as the dialog's name with `Semantics(namesRoute: true, label:)` on the dialog, the title made a level-2 heading with `Semantics(container: true, headingLevel: 2)`, and the message kept a node of its own with `Semantics(container: true)` | `showDialog`, `Dialog` | No parameter of a Material dialog names it on the web ([FL-700](flutter-limitations.md#fl-700)), filled with the documented property, as S06's `good-cupertino` names its route with `namesRoute`; the title is no heading and the text merges into the dialog's node ([FL-701](flutter-limitations.md#fl-701)), filled with `headingLevel` and `container` | R1, R2, R3, R4, R5, R6, R7: APG Dialog (Modal), HTML `dialog`, MDN dialog role, accessibilityViewIsModal, Flutter's showDialog and Dialog documentation, 4.1.2, 2.4.3, 2.1.2 | not custom |

## C09 Alert and confirmation dialog

Flagged: none.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `showDialog` with an `AlertDialog`, built from its own parameters: `semanticLabel` set to the title, the title made a level-2 heading with `Semantics(headingLevel: 2)`, and keyboard focus put on Cancel with `TextButton(autofocus: true)` | `showDialog`, `AlertDialog` | `AlertDialog` names its route "Alert" or nothing, not by its title ([FL-700](flutter-limitations.md#fl-700)), filled with its own `semanticLabel`; on the web that names a node inside the alert, not the alert, which VoiceOver on macOS announced as a group ([FL-721](flutter-limitations.md#fl-721)), not filled: its workaround, `Dialog(semanticsRole:)` named round, is a custom solution not vetted by a real-world example, not built; focus goes to the route, not a choice, filled with the button's own `autofocus`; the message is no description on the web ([FL-720](flutter-limitations.md#fl-720)), not filled | R1, R2, R3, R4, R5, R6: APG Alert and Message Dialogs, APG Dialog (Modal), MDN alertdialog role, HTML `dialog`, the iOS reference's Alerts and Confirmation Dialogs, Flutter's AlertDialog and showDialog documentation, 4.1.2, 2.4.3, 2.1.1 | not custom |

## C10 Bottom sheet

Flagged: `good-material`, `good-cupertino`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | One `Semantics` round the sheet's content, `role: SemanticsRole.dialog` with `scopesRoute`, `explicitChildNodes`, `namesRoute` and the title as its `label`, after the `Semantics` that `AlertDialog` puts round its own content, with the role added | `showModalBottomSheet` | The sheet has no dialog role and is named "Dialog" or nothing, not by its title ([FL-740](flutter-limitations.md#fl-740)), and on the web the browser's focus is not moved into it ([FL-741](flutter-limitations.md#fl-741)) | R1, R2, R3, R4: APG Dialog (Modal), HTML `dialog`, iOS Sheets, Android Compose ModalBottomSheet layouts, 4.1.2, 2.4.3 | custom |
| `good-cupertino` | The `Semantics` of `good-material` round the popup's content, and an `Actions` for `ButtonActivateIntent` round each `CupertinoButton`, so that Enter works on the web | `showCupertinoModalPopup` | The popup scopes no route, has no dialog role and no name ([FL-740](flutter-limitations.md#fl-740)), and on the web the browser's focus is not moved into it ([FL-741](flutter-limitations.md#fl-741)); Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2, R3, R4: APG Dialog (Modal), HTML `dialog`, iOS Sheets, APG Button, 4.1.2, 2.4.3 | custom |

## C11 Popover

Flagged: `good-material`, `good-widgets`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | On a `MenuAnchor`: the button's expanded state (and on iOS its value), a `PopScope` for Back, `Semantics(onDismiss:)` on the popover, and on iOS a `FocusSemanticEvent` into the popover and back | None: Flutter has no popover; `MenuAnchor` is a menu's anchor | No anchor exposes the button's state (C14's probe), closes on Back ([FL-481](flutter-limitations.md#fl-481)), has the dismiss action, or moves VoiceOver ([FL-184](flutter-limitations.md#fl-184)) | R1, R2, R3, R4, R5: iOS: Popovers, MDN: Using the Popover API, HTML: the popover attribute, HTML: close requests | custom |
| `good-widgets` | On a `RawMenuAnchor`: the placing, in its overlay builder; the rest as `good-material` | None: Flutter has no popover; `RawMenuAnchor` is the widgets layer's anchor for menus and other overlays | As `good-material` | R1, R2, R3, R4, R5: iOS: Popovers, MDN: Using the Popover API, HTML: the popover attribute, HTML: close requests | custom |

## C12 Tooltip

Flagged: `good-cupertino`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `Tooltip(message:, ignorePointer: false, excludeFromSemantics: true)` round an `IconButton` named by `Icon(semanticLabel:)`, and a focus outline through the button's own `style` | `Tooltip` | The pointer cannot reach a default tooltip ([FL-247](flutter-limitations.md#fl-247)), filled with its own parameter; a faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R2, R3, R4: 1.4.13, Understanding 1.4.13, F95, APG, MDN title, Flutter's Tooltip documentation, 4.1.2, C01 | not custom |
| `good-cupertino` | An `Actions` for `ButtonActivateIntent` round the `CupertinoButton`, so that Enter works on the web; the tooltip itself is Material's `Tooltip` through its parameters | None: Cupertino has no tooltip; Material's `Tooltip` is used, with `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)); the box over the button ([FL-250](flutter-limitations.md#fl-250)) and the faint ring ([FL-431](flutter-limitations.md#fl-431)), filled with parameters | R2, R3, R4: 1.4.13, Understanding 1.4.13, F95, APG, MDN title, Flutter's Tooltip documentation, 4.1.2, C01 | custom |
| `good-description` | Nothing is built: `MergeSemantics` round `Tooltip(message:, ignorePointer: false)` round an `OutlinedButton`, so that the tooltip is on the button | `Tooltip` | A tooltip round a Material button stays on a node of its own ([FL-040](flutter-limitations.md#fl-040)), filled with the documented merge | R2, R3, R4: 1.4.13, Understanding 1.4.13, F95, APG, MDN title, Flutter's Tooltip documentation, 4.1.2, C01 | not custom |

## C13 Snackbar and transient messages

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-action` | Nothing: `ScaffoldMessenger.clearSnackBars` and `showSnackBar` with a `SnackBarAction` (which makes it stay, by `persist`'s default) and `showCloseIcon`; Undo's result on a line of the page in `Semantics(liveRegion: true)`, the documented property, as its documentation describes; an Undo used after the example has gone changes nothing; the action's focus colours through its own `textColor` and `backgroundColor`, and a focus outline on the page's button through its `style` | `SnackBar` | A faint focus tint on the action and the page's button ([FL-430](flutter-limitations.md#fl-430)), filled with their own parameters; the close icon's is not filled ([FL-294](flutter-limitations.md#fl-294)); a SnackBar shown from the action is hidden with a screen reader on ([FL-296](flutter-limitations.md#fl-296)), not worked round | R1, R2, R4: Understanding 4.1.3, APG Alert, Android Compose Popup messages, Understanding 2.2.1, 2.1.1 | not custom |
| `good-message` | Nothing: `ScaffoldMessenger.clearSnackBars` and `showSnackBar` with a message only, and the same news in a line of the page | `SnackBar` | none | R1, R3: Understanding 4.1.3, APG Alert, Understanding 2.2.1 | not custom |
| `good-banner` | Nothing: `ScaffoldMessenger.clearMaterialBanners` and `showMaterialBanner`; going online on a line of the page in `Semantics(liveRegion: true)`; a Go online used after the example has gone hides its own banner only (`hideCurrentMaterialBanner`); a focus outline on its `TextButton` and the page's button through their `style` | `MaterialBanner` | A faint focus tint on a `TextButton` ([FL-430](flutter-limitations.md#fl-430)), filled with its `style` | R1, R2, R4: Understanding 4.1.3, APG Alert, Android Compose Popup messages, Understanding 2.2.1, 2.1.1 | not custom |

## C14 Menu and menu button

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-anchor` | Nothing: `MenuAnchor` with `childFocusNode`, as Flutter's own sample, and `MenuItemButton`s with `autofocus` on the first, a documented parameter | `MenuAnchor` | none: what it lacks is not filled ([FL-775](flutter-limitations.md#fl-775), [FL-776](flutter-limitations.md#fl-776)) | R4, R5, R6: APG Menu Button, APG Menu and Menubar | not custom |
| `good-popup` | Nothing: `PopupMenuButton` with `icon:` and `tooltip:`, and `PopupMenuItem`s | `PopupMenuButton` | none ([FL-775](flutter-limitations.md#fl-775), [FL-777](flutter-limitations.md#fl-777)) | R2, R3, R6, R7: APG Menu Button, Android Compose Dropdown menus | not custom |
| `good-cupertino` | Nothing: `CupertinoMenuAnchor` with `childFocusNode`, as Flutter's own sample, and `CupertinoMenuItem`s with `autofocus` on the first | `CupertinoMenuAnchor` | none ([FL-775](flutter-limitations.md#fl-775), [FL-776](flutter-limitations.md#fl-776)) | R4, R5, R6: APG Menu Button, APG Menu and Menubar | not custom |

## C16 Toolbar

Flagged: `good-widgets`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: an `AppBar` with `primary: false`, `automaticallyImplyLeading: false` and `excludeHeaderSemantics: true`, its title the toolbar's visible label and its `actions` three `IconButton`s named by their `tooltip` | `AppBar` | none filled: the toolbar role ([FL-790](flutter-limitations.md#fl-790)), one Tab stop and the arrow keys on the web ([FL-791](flutter-limitations.md#fl-791)), and the large content viewer on iOS ([FL-025](flutter-limitations.md#fl-025)) are left as limitations | R1, R2, R3, R5: iOS: Toolbars, APG Toolbar, MDN toolbar role, Flutter's AppBar and IconButton documentation, 4.1.2, 2.1.1 | not custom |
| `good-widgets` | A group of three `IconButton`s put together by hand: `Semantics(container: true, explicitChildNodes: true, label:)` for the group and its name, a `FocusScope` whose node stops the arrow keys at the ends and lets Tab leave (`directionalTraversalEdgeBehavior: stop`, `traversalEdgeBehavior: parentScope`), a `FocusTraversalGroup`, and `Shortcuts` that map the Left and Right arrow keys to `DirectionalFocusIntent` | None: Flutter has no toolbar widget for the body of a screen; `AppBar` is a screen's bar | The toolbar's name on the web, as a group ([FL-790](flutter-limitations.md#fl-790)); the arrow keys on the web, which scroll by default ([FL-791](flutter-limitations.md#fl-791)), and the arrow keys leaving at the ends ([FL-792](flutter-limitations.md#fl-792)); the role and one Tab stop are not filled | R1, R2, R3, R4: APG Toolbar, MDN toolbar role, Flutter's DirectionalFocusIntent and FocusTraversalGroup documentation, 4.1.2, 2.1.1 | custom |

## C17 Carousel

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-widgets` | Nothing: a `PageView` moved by two `OutlinedButton`s through its `PageController`; `Semantics(container: true)` round the carousel and each slide, named by their visible titles; `Semantics(liveRegion: true)` on the visible "Slide 2 of 5"; a focus outline on the buttons through their own `style` | `PageView` | No keys ([FL-463](flutter-limitations.md#fl-463)), filled with the buttons; no count of the slides ([FL-861](flutter-limitations.md#fl-861)), filled with the text; a faint focus tint on Save ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style`; the role description ([FL-860](flutter-limitations.md#fl-860)) is left as a limitation | R1, R2, R6 to R12: iOS Carousels, APG Carousel, 2.5.1, 2.1.1, 4.1.2 | not custom |
| `good-material` | Nothing: a `CarouselView.weighted` with `flexWeights`, `itemSnapping` and `enableSplash: false`, moved by its `CarouselController`'s `jumpTo`; `ExcludeFocus`, a documented exclusion, round the slides not shown; the rest, the focus outline too, as in `good-widgets` | `CarouselView` | As `good-widgets`, the focus tint ([FL-430](flutter-limitations.md#fl-430)) too, and a slide that is a control by default ([FL-862](flutter-limitations.md#fl-862)), an unseen Tab stop ([FL-864](flutter-limitations.md#fl-864)) and an `animateToItem` that can stop short ([FL-865](flutter-limitations.md#fl-865)), filled with that parameter, the exclusion and `jumpTo` | R1, R2, R6 to R12: as `good-widgets` | not custom |

## C18 Card

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `Card(semanticContainer: false)`, as its documentation says for a card with different kinds of content; `Semantics(headingLevel: 3)` on the title; `Image(semanticLabel:)`; `TextButton`s named with `Text(semanticsLabel:)` and given a focus outline through their own `style` | `Card`, `TextButton` | The card's texts join one heading by default ([FL-269](flutter-limitations.md#fl-269)), filled with its own parameter; a faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R1, R2, R3, R4, R5: iOS Cards, MDN article, Card documentation, S01, S02 | not custom |
| `good-tappable` | Nothing: a `ListTile(onTap:)` with a title and a subtitle, in a `Card` | `Card`, `ListTile` | An `InkWell` card has no button role ([FL-401](flutter-limitations.md#fl-401)), filled by using `ListTile` | R6, R7: iOS Cards, Card documentation, ARIA button | not custom |
| `good-cupertino` | Nothing is built: a `DecoratedBox` in Cupertino's grouped background, with `Semantics(headingLevel: 3)` on the title and `Image(semanticLabel:)` | None: Cupertino has no card | none | R1, R2, R3: iOS Cards, MDN article, S02 | not custom |

## C19 Data table

Nothing flagged. All four are borderline for the named group round the table,
as S09's `good-named-group` and F07's `good-group` are.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-data-table` | A named group: `Semantics(container: true, explicitChildNodes: true, label:)` round the table and its title, the drawn title in `ExcludeSemantics`. The rest is `DataTable`, with `Text(semanticsLabel:)` in each value | `DataTable`, which has no name | No name for a table ([FL-933](flutter-limitations.md#fl-933)); no row heading ([FL-930](flutter-limitations.md#fl-930)), and off the web no headings at all ([FL-024](flutter-limitations.md#fl-024)), filled with words | R1, R2, R4, R5: WAI tables tutorial, APG Table, iOS Data Tables | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |
| `good-table` | The same group. `Semantics(role: SemanticsRole.columnHeader)` on each heading, which is what `DataTable` does and a role that is for this; no control has it | `Table`, `DataTable` | As `good-data-table`; a plain `Table` marks no headings ([FL-024](flutter-limitations.md#fl-024)) | R1, R2, R4, R5: the same | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |
| `good-sort-buttons` | The same group. A `TextButton.icon` in each `DataColumn.label`, a parameter that takes any widget, in place of `onSort` and the arrow `DataTable` draws; the arrow named with `Icon(semanticLabel:)` | `DataTable(sortColumnIndex:)` with `DataColumn(onSort:)` | `onSort` makes no button ([FL-932](flutter-limitations.md#fl-932)) and the sort is not said ([FL-931](flutter-limitations.md#fl-931)); a faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R6, R7, R8: APG Sortable table, 4.1.2 | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. The button keeps its own role, focus and keys, but it stands where `DataTable` has a mechanism of its own |
| `good-checkboxes` | The same group. A `Checkbox(semanticLabel:)` in a `DataCell` of each row, in `Semantics(container: true)`, in place of the checkboxes of `DataRow.onSelectChanged`; `DataRow.selected` for the row's colour. The focus line is the `Checkbox`'s own `side` | `DataTable` with `DataRow(onSelectChanged:)` | `DataTable`'s own checkboxes have no name ([FL-934](flutter-limitations.md#fl-934)); a control merges into its cell on the web ([FL-935](flutter-limitations.md#fl-935)); a faint focus tint ([FL-430](flutter-limitations.md#fl-430)) | R7, R8: APG Table, 4.1.2 | borderline: As S09 `good-named-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. The checkbox is Flutter's, but it stands where `DataTable` has one of its own |

## C26 Progress indicator

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-linear` | Nothing: `LinearProgressIndicator(value:, semanticsLabel:)`, the visible words in `ExcludeSemantics`, and the status line in `Semantics(liveRegion: true)` | `LinearProgressIndicator`; `Semantics.liveRegion` | A change of the bar's value is not announced ([FL-254](flutter-limitations.md#fl-254)), filled with the documented live region | R1, R2, R4, R5: iOS Progress Indicators, MDN: progress, ARIA progressbar, Understanding 4.1.3, ARIA25 | not custom |

## C27 Charts

Nothing flagged. Flutter has no chart widget
([FL-870](flutter-limitations.md#fl-870)), so each chart is drawn; the
points are text, with no role, state, focus, key or action, given through
the property Flutter documents for a painter's semantics.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-data-points` | The drawing. Its semantics are `CustomPainter.semanticsBuilder` as documented, one labelled node for each bar; a `TextButton` with a focus outline through its own `style` | `CustomPaint` with `CustomPainter.semanticsBuilder` | No chart widget (FL-870); a faint focus tint on a `TextButton` ([FL-430](flutter-limitations.md#fl-430)), filled with its `style` | R1 to R6: iOS Charts, Android Compose Text Alternatives, W3C G95, F13 and F20, MDN canvas, Flutter's CustomPainter.semanticsBuilder documentation | not custom |
| `good-series-shapes` | The drawing. Its semantics are `CustomPainter.semanticsBuilder` as documented, one labelled node for each quarter | `CustomPaint` with `CustomPainter.semanticsBuilder` | No chart widget (FL-870); one painter's points are a flat list ([FL-873](flutter-limitations.md#fl-873)), so each names both series | R1, R2, R3, R5: iOS Charts, Android Compose Text Alternatives, W3C G111, MDN canvas, Flutter's CustomPainter.semanticsBuilder documentation | not custom |

## F01 Text fields and labels


Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-label` | Nothing: `InputDecoration(labelText:)` | `TextField` | none | R1, R2, R5: iOS Text Fields, Android View Input Field Labels, Android Compose TextField Controls, MDN textarea | not custom |
| `good-label-above` | Nothing is built: the field is named with `Semantics(label:)`, and the visible label above it is in `ExcludeSemantics` | `TextField` | none | R1, R4: iOS Text Fields, Android View Input Field Labels, Android Compose TextField Controls, MDN label | not custom |
| `good-cupertino` | Nothing is built: `Semantics(label:)` on the `CupertinoTextField`, and the form row's prefix in `ExcludeSemantics` | `CupertinoTextField` in a `CupertinoFormRow` | The field has no label ([FL-016](flutter-limitations.md#fl-016)), filled with a name only | R1, R4: iOS Text Fields, Android View Input Field Labels, Android Compose TextField Controls, MDN label | not custom |

## F02 Input instructions

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-helper` | Nothing is built: `Semantics(hint:)` with the helper text's words round `TextField(helperText:, helperMaxLines:)` | `TextField` with `InputDecoration.helperText` | Helper text is not tied to its field ([FL-140](flutter-limitations.md#fl-140)), filled with a hint only; one line by default ([FL-141](flutter-limitations.md#fl-141)) | R1, R2, R3, R5, R6: iOS Input Instructions, WCAG G89, WCAG ARIA1, MDN: aria-describedby, MDN: placeholder, Understanding 3.3.2, WCAG 1.4.4 | not custom |
| `good-cupertino` | Nothing is built: `Semantics(label:, hint:)` on the field, the visible label in `ExcludeSemantics` | `CupertinoFormRow(helper:)` | The field has no label or hint ([FL-016](flutter-limitations.md#fl-016)), filled with text only | R1, R2, R3, R5, R6: iOS Input Instructions, WCAG G89, WCAG ARIA1, MDN: aria-describedby, MDN: placeholder, Understanding 3.3.2, WCAG 1.4.4 | not custom |
| `good-before` | Nothing is built: a `Text` above the field, and `Semantics(label:, hint:)` on it, with the visible label in `ExcludeSemantics` | `TextField` | none | R1, R2, R3, R4, R5, R6: iOS Input Instructions, WCAG G89, WCAG ARIA1, MDN: aria-describedby, Android Compose TextField Controls, MDN: placeholder, Understanding 3.3.2, WCAG 1.4.4 | not custom |

## F03 Keyboard types

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-contact` | Nothing: `TextField(keyboardType:, autofillHints:, textInputAction:)` | `TextField` | none | R1, R2, R3, R5: Android View Keyboard Types, Android Compose Keyboard Types and Options, MDN: inputmode, Understanding 1.3.5, H98, MDN: autocomplete, MDN: enterkeyhint | not custom |
| `good-amount` | Nothing: `TextField(keyboardType: TextInputType.numberWithOptions(decimal: true))` | `TextField` | none | R1, R5: Android View Keyboard Types, Android Compose Keyboard Types and Options, MDN: inputmode, MDN: enterkeyhint | not custom |
| `good-cupertino` | Nothing is built: `Semantics(label:)` on the field, the visible label in `ExcludeSemantics` | `CupertinoTextField` | The field has no label ([FL-016](flutter-limitations.md#fl-016)), filled with a name only | R1, R2, R3, R5: Android View Keyboard Types, Android Compose Keyboard Types and Options, MDN: inputmode, Understanding 1.3.5, H98, MDN: autocomplete, MDN: enterkeyhint | not custom |
| `good-sign-in` | Nothing: `AutofillGroup` and two `TextField`s, one with `obscureText: true` | `AutofillGroup`, `TextField` | none | R2, R4, R5: Android View Keyboard Types, Understanding 1.3.5, H98, MDN: autocomplete, Android Compose Keyboard Types and Options, MDN: input type=password, MDN: enterkeyhint | not custom |

## F04 Autofill and input purpose

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-address` | Nothing: `AutofillGroup` round five `TextField(autofillHints:)`; on the web the city and the state are given the HTML tokens as their hints (`kIsWeb ? 'address-level2' : AutofillHints.addressCity`), the different string per platform the `autofillHints` documentation advises for a hint with no platform value | `AutofillGroup`, `TextField` | none | R1, R3, R4: Android View Autofill Input Fields, Android Compose Autofill Controls, MDN: autocomplete, H98 | not custom |
| `good-new-account` | Nothing: `AutofillGroup`, two `TextField`s (`AutofillHints.email`, and `AutofillHints.newPassword` with `obscureText: true`), and `TextInput.finishAutofillContext()` on a `FilledButton` | `AutofillGroup`, `TextField`, `TextInput.finishAutofillContext` | none | R1, R4: Android View Autofill Input Fields, Android Compose Autofill Controls, MDN: autocomplete | not custom |
| `good-one-time-code` | Nothing: `TextField(autofillHints: [AutofillHints.oneTimeCode])` | `TextField` | none | R1: MDN: autocomplete | not custom |
| `good-cupertino` | Nothing is built: `Semantics(label:)` on each field, the visible label in `ExcludeSemantics`, in an `AutofillGroup` | `CupertinoTextField`, `AutofillGroup` | The field has no label ([FL-016](flutter-limitations.md#fl-016)), filled with a name only | R1, R4: Android View Autofill Input Fields, Android Compose Autofill Controls, MDN: autocomplete | not custom |

## F05 Redundant entry

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-same-as-shipping` | Nothing: a `CheckboxListTile` whose `onChanged` sets the billing fields' `TextEditingController.text` from the shipping fields' | `CheckboxListTile`, `TextFormField` | none | R1, R2, R3: iOS Redundant Entry, Android View and Compose Autofill (Supply known application data), Understanding 3.3.7, G221 | not custom |
| `good-steps` | Nothing: the second step is a `MaterialPageRoute` pushed with the first step's text, which its field takes as `initialValue` | `Navigator.push`, `TextFormField` | none | R1, R2, R3: iOS Redundant Entry, Android View and Compose Autofill (Supply known application data), Understanding 3.3.7, G221 | not custom |
| `good-cupertino` | Nothing is built: `MergeSemantics` round a `CupertinoListTile` with a trailing `CupertinoSwitch` and `onTap`, as the `CupertinoSwitch` documentation shows (as F09's `good-cupertino`); each field a `CupertinoTextField` with `Semantics(label:)` and its visible label in `ExcludeSemantics` | `CupertinoSwitch` in a `CupertinoListTile`, `CupertinoTextField` | The field has no label ([FL-016](flutter-limitations.md#fl-016)), filled with a name only | R1, R2, R3: iOS Redundant Entry, Android View and Compose Autofill (Supply known application data), Understanding 3.3.7, G221 | not custom |

## F06 Error identification and announcement

Flagged: `good-form`, `good-cupertino`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-form` | The move to the first field in error: `FocusNode.requestFocus()`, then a `FocusSemanticEvent` a frame later so that VoiceOver on iOS follows | `Form` and `TextFormField`, which show, announce, and mark the error but move no focus | VoiceOver on iOS does not follow keyboard focus ([FL-184](flutter-limitations.md#fl-184)) | R1, R2, R3, R4, R5, R6: iOS Error Validation, Android View Input Error Announcements, Android View, MDN: aria-invalid | custom |
| `good-cupertino` | An error field assembled by hand: `FormField` round a `CupertinoFormRow`; `Semantics(label:, hint:, validationResult:)` on the field; the error a live region where announcements are not supported; the focus move of `good-form` | `CupertinoTextFormFieldRow`, not used: its error is not announced on Android ([FL-182](flutter-limitations.md#fl-182)) and its field has no label ([FL-016](flutter-limitations.md#fl-016)) | [FL-182](flutter-limitations.md#fl-182); [FL-016](flutter-limitations.md#fl-016); [FL-184](flutter-limitations.md#fl-184) | R1, R2, R3, R4, R5, R6: iOS Error Validation, Android View Input Error Announcements, Android View, MDN: aria-invalid | custom |

## F07 Checkbox

Flagged: `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-tile` | Nothing: `CheckboxListTile` | `CheckboxListTile` | none | R1, R2, R3, R5, R7: Android Compose Checkbox Controls, iOS Checkboxes, MDN: input type=checkbox, APG Checkbox | not custom |
| `good-cupertino` | The box and its text merged into one control (`MergeSemantics`, through `TestId`), and a `GestureDetector` so that a tap on the text changes the box | `CupertinoCheckbox`; Cupertino has no list tile for a checkbox, Material has `CheckboxListTile` | none | R1, R2, R3, R5, R7: Android Compose Checkbox Controls, iOS Checkboxes, MDN: input type=checkbox, APG Checkbox | borderline: The merge is what the `MergeSemantics` documentation describes for a checkbox and its text, and the box keeps its own role, state, and keys; but the labelled row, with a `GestureDetector` on the text, is assembled by hand where Material has a widget for it. |
| `good-custom` | A checkbox drawn by hand: `Semantics(checked:, enabled: true, label:, onTap:)`; Space from `FocusableActionDetector`; a focus ring of its own | None for a drawn control | Dimmed without `enabled` ([FL-033](flutter-limitations.md#fl-033)) | R1, R2, R3, R5, R7: Android Compose Checkbox Controls, iOS Checkboxes, MDN: input type=checkbox, APG Checkbox | custom |
| `good-mixed` | Nothing: `CheckboxListTile(tristate: true, value: null)` | `CheckboxListTile` | None filled (the mixed state is lost on most platforms, [FL-044](flutter-limitations.md#fl-044), and left as it is) | R4: APG Checkbox, MDN: input type=checkbox | not custom |
| `good-group` | A named group: `Semantics(container: true, explicitChildNodes: true, label:)` round the boxes, the visible question in `ExcludeSemantics` | None for a named group of checkboxes | none | R6: iOS Checkboxes, APG Checkbox | borderline: Only a name is given, with documented `Semantics` properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |

## F08 Radio group

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-group` | Nothing: `RadioGroup` round a `Text` and three `RadioListTile`s | `RadioGroup`, `RadioListTile` | None filled (`RadioGroup` has no label parameter, [FL-046](flutter-limitations.md#fl-046); the text inside names it) | R1, R2, R3, R4, R5, R7: Android Compose RadioButton Groups, MDN: input type=radio, APG Radio Group, iOS Radio Buttons, MDN: fieldset | not custom |
| `good-cupertino` | Each `CupertinoRadio` merged with its text (`MergeSemantics`, through `TestId`), with a `GestureDetector` so that a tap on the text chooses it | `RadioGroup`, `CupertinoRadio`; Cupertino has no list tile for a radio button | none | R1, R2, R3, R4, R5, R7: Android Compose RadioButton Groups, MDN: input type=radio, APG Radio Group, iOS Radio Buttons, MDN: fieldset | borderline: As F07 `good-cupertino`: the merge is documented and the radio button keeps its own role, state, and keys, but the labelled row is assembled by hand. |
| `good-custom` | The drawing of a `RawRadio`: a ring from its builder, a focus ring drawn from its focus node, and the row merged with its text, with a `GestureDetector` on the text | `RawRadio` and `RadioGroup`, which are used: they give the role, the state, focus, and the arrow keys | none | R1, R2, R3, R4, R5, R7: Android Compose RadioButton Groups, MDN: input type=radio, APG Radio Group, iOS Radio Buttons, MDN: fieldset | borderline: The control is the framework's own `RawRadio`, used through its documented parameters; what is by hand is its drawing, a focus ring, and the merged row with a tap on the text. |
| `good-context` | Nothing: `Text(semanticsLabel:)` as each tile's title | `RadioListTile` | none | R6: Android Compose RadioButton Groups | not custom |

## F09 Switch

Flagged: `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-tile` | Nothing: `SwitchListTile` | `SwitchListTile` | none | R1, R2, R3, R4, R5, R7: Android Compose Switch Controls, iOS Toggles, APG Switch, MDN: ARIA switch role, MDN switch role | not custom |
| `good-cupertino` | Nothing is built: `MergeSemantics` round a `CupertinoListTile` with a trailing `CupertinoSwitch` and `onTap`, as the `CupertinoSwitch` documentation shows | `CupertinoSwitch` in a `CupertinoListTile` | none | R1, R2, R3, R4, R5, R7: Android Compose Switch Controls, iOS Toggles, APG Switch, MDN: ARIA switch role, MDN switch role | not custom |
| `good-custom` | A switch drawn by hand: `Semantics(toggled:, enabled: true, label:, onTap:)`; Space and Enter from `FocusableActionDetector`; a focus ring of its own | None for a drawn control | Dimmed without `enabled` ([FL-033](flutter-limitations.md#fl-033)) | R1, R2, R3, R4, R5, R7: Android Compose Switch Controls, iOS Toggles, APG Switch, MDN: ARIA switch role, MDN switch role | custom |
| `good-group` | A named group: `Semantics(container: true, explicitChildNodes: true, label:)` round the switches, the visible question in `ExcludeSemantics` | None for a named group of switches | none | R6: APG Switch | borderline: As F07 `good-group`: only a name, with documented properties, but a group node that no widget provides. |

## F10 Slider

Flagged: `good-material`, `good-cupertino`, `good-custom`, `good-value-text`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Home and End keys, from a `CallbackShortcuts` round the `Slider` | `Slider` | No Home or End keys ([FL-122](flutter-limitations.md#fl-122)) | R1, R2, R3, R4, R5: iOS Sliders, Android Compose Slider and RangeSlider Controls, APG Slider, MDN: input type=range, MDN, Android Compose Slider, G216 | custom |
| `good-cupertino` | The keyboard for a `CupertinoSlider`: `FocusableActionDetector` with the APG keys, a focus ring, and two buttons a step down and up | `CupertinoSlider` | No keyboard focus ([FL-120](flutter-limitations.md#fl-120)); moves only when its thumb is dragged ([FL-121](flutter-limitations.md#fl-121)) | R1, R2, R3, R4, R5: iOS Sliders, Android Compose Slider and RangeSlider Controls, APG Slider, MDN: input type=range, MDN, Android Compose Slider, G216 | custom |
| `good-custom` | A slider drawn by hand: `Semantics(slider: true, label:, value:, increasedValue:, decreasedValue:, onIncrease:, onDecrease:)` round a track that takes a tap and a drag, with the APG keys from `FocusableActionDetector` | `Slider`, `CupertinoSlider`; none for a drawn slider | none | R1, R2, R3, R4, R5: iOS Sliders, Android Compose Slider and RangeSlider Controls, APG Slider, MDN: input type=range, MDN, Android Compose Slider, G216 | custom |
| `good-value-text` | The Home and End keys of `good-material`; the value text itself is the slider's own `semanticFormatterCallback` | `Slider` | No Home or End keys ([FL-122](flutter-limitations.md#fl-122)) | R3: APG Slider, Android Compose Slider | custom |

## F11 Multi-thumb (range) slider

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `RangeSlider` through its documented parameters (`divisions`, `labels`, `semanticFormatterCallback`), and `Semantics(identifier:, container: true)` round it and its label | `RangeSlider` | none filled: the thumbs' names ([FL-620](flutter-limitations.md#fl-620)), their keys ([FL-621](flutter-limitations.md#fl-621)) and their limits ([FL-125](flutter-limitations.md#fl-125), [FL-623](flutter-limitations.md#fl-623)) are left as limitations | R1, R2, R3, R6: APG Slider (Multi-Thumb), Compose Slider and RangeSlider Controls, Flutter's RangeSlider documentation, 4.1.2, 2.5.7 | not custom |

## F12 Stepper / spinbutton

Nothing flagged. None of the three is a spin button: Flutter has none
([FL-630](flutter-limitations.md#fl-630)), and what each leaves unmet is
not filled ([FL-631](flutter-limitations.md#fl-631)).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `TextField` with `keyboardType: TextInputType.number`, `FilteringTextInputFormatter.digitsOnly` and `labelText`, between `IconButton`s with `tooltip`, `onPressed: null` at a limit | none (FL-630); the nearest is a number `TextField` and two `IconButton`s | none ([FL-631](flutter-limitations.md#fl-631), [FL-633](flutter-limitations.md#fl-633)) | R6, R7: APG Spinbutton, MDN input type=number | not custom |
| `good-cupertino` | Nothing is built: `Semantics(label:)` on the `CupertinoTextField`, its visible label in `ExcludeSemantics`, as F01; `CupertinoButton`s whose `Icon` has a `semanticLabel` | none (FL-630); the nearest is a `CupertinoTextField` and two `CupertinoButton`s | The field has no label ([FL-016](flutter-limitations.md#fl-016)), filled with a name only | R6: APG Spinbutton, MDN input type=number | not custom |
| `good-live-value` | Nothing: a `Text` in `Semantics(liveRegion: true)`, a documented property applied as its API documentation describes, between `IconButton`s with `tooltip` | none (FL-630) | none (FL-631, FL-633) | R4, R7: APG Spinbutton | not custom |

## F13 Select, picker, and listbox

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-form-field` | Nothing: `DropdownButtonFormField` named by `InputDecoration(labelText:)` | `DropdownButtonFormField` | none: what it lacks is not filled ([FL-640](flutter-limitations.md#fl-640), [FL-641](flutter-limitations.md#fl-641)) | R1, R4, R6, R7: iOS Pickers, Android Views Dropdown selection menus, APG select-only combobox, MDN: select | not custom |
| `good-picker` | The picker merged with the text above it (`MergeSemantics`), so that its node takes the text as its name; `itemExtent` from the text scaler so that rows grow with the text | `CupertinoPicker`, which has no label parameter | none ([FL-640](flutter-limitations.md#fl-640), [FL-644](flutter-limitations.md#fl-644)) | R1, R3: iOS Pickers | borderline: as F08 `good-cupertino`: the merge is documented and the picker keeps its own value and adjust actions, but the labelled control is assembled by hand. |
| `good-popup-picker` | The label as text in the sample's `CupertinoButton`, before the value, so that the button is named by it (the button's own child); the picker in the popup is `good-picker`'s; the popup sized to the picker instead of the sample's 216 pixels, and given the Cupertino text style for its label | `CupertinoPicker` in `showCupertinoModalPopup`, as `CupertinoPicker`'s own sample | none ([FL-640](flutter-limitations.md#fl-640), [FL-644](flutter-limitations.md#fl-644), on the web [FL-002](flutter-limitations.md#fl-002)) | R1, R3, R7: iOS Pickers | not custom |

## F14 Multi-selection list

Nothing flagged. The list is S08's: the roles that `SemanticsRole.list` and
`SemanticsRole.listItem` document, through `Semantics(role:)`, named with
`Semantics(label:)` and the visible label in `ExcludeSemantics`; each item is
a `CheckboxListTile` used through its own parameters. No widget makes a
listbox, and none is built ([FL-650](flutter-limitations.md#fl-650)).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-checkbox-list` | Nothing: `Semantics(role: SemanticsRole.list, label:, explicitChildNodes: true)` round a `Column`, `Semantics(role: SemanticsRole.listItem, explicitChildNodes: true)` round each `CheckboxListTile`, the visible label in `ExcludeSemantics` | `CheckboxListTile`, `SemanticsRole.list`, `SemanticsRole.listItem`; none for a listbox | None filled (no listbox, [FL-650](flutter-limitations.md#fl-650); not one Tab stop, [FL-791](flutter-limitations.md#fl-791)) | R1, R3, R4, R6: iOS Multi-selection lists, APG Listbox, MDN: select | not custom |

## F15 Combobox and autocomplete

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-autocomplete` | Nothing: `Autocomplete` with its field built by `fieldViewBuilder`, a `TextFormField` with `InputDecoration(labelText:)` and `onEditingComplete`, as their documentation describes | `Autocomplete` | None filled (no combo box role, open state or active option, [FL-660](flutter-limitations.md#fl-660), [FL-661](flutter-limitations.md#fl-661), [FL-662](flutter-limitations.md#fl-662); left as they are) | R1 to R8: APG Combobox, iOS Search Suggestions, Android View Autocomplete input controls, Android Compose Exposed dropdown menus, MDN: datalist | not custom |
| `good-dropdown-menu` | Nothing: `DropdownMenu(label:, requestFocusOnTap: true, enableFilter: true, showTrailingIcon: false)` | `DropdownMenu` | None filled ([FL-660](flutter-limitations.md#fl-660), [FL-662](flutter-limitations.md#fl-662), [FL-665](flutter-limitations.md#fl-665) left as they are) | R1 to R8: APG Combobox, iOS Search Suggestions, Android View Autocomplete input controls, Android Compose Exposed dropdown menus, MDN: datalist | not custom |

## F16 Date and time pickers

Flagged: none.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-date` | Nothing: `showDatePicker` through its documented parameters (`currentDate`, `selectableDayPredicate`, `helpText`, `fieldLabelText`, `errorFormatText`, `errorInvalidText`), opened from an `OutlinedButton.icon`; the dialog named by its title with `Semantics(namesRoute: true, label:)` given by the picker's `builder`, as C08's `good-material` names its dialog | `showDatePicker`, `OutlinedButton` | No parameter of the picker names its dialog on the web ([FL-700](flutter-limitations.md#fl-700)), filled with the documented property; no grid ([FL-670](flutter-limitations.md#fl-670)) and only the arrow keys ([FL-671](flutter-limitations.md#fl-671)) are left as they are | R1, R2, R3, R5, R6, R7: APG Date Picker Dialog, MDN input type=date, F02, F06, 4.1.2, 2.1.1 | not custom |
| `good-time` | Nothing: `showTimePicker` with `helpText` and the same `builder`, its keyboard button left in, opened from an `OutlinedButton.icon` | `showTimePicker`, `OutlinedButton` | The dialog's name on the web ([FL-700](flutter-limitations.md#fl-700)); the dial's lack of keys ([FL-672](flutter-limitations.md#fl-672)) is met by the picker's own typed mode, not filled | R1, R2, R7, R8: MDN input type=time, iOS Date & Time Pickers, 4.1.2, 2.1.1 | not custom |

## F17 Segmented control

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `SegmentedButton` of text `ButtonSegment`s, Year `enabled: false`, in `Semantics(container: true)` round it and its visible label, which names the group | `SegmentedButton` | none filled: the radio role and position ([FL-680](flutter-limitations.md#fl-680)) and the radio group's keyboard ([FL-681](flutter-limitations.md#fl-681)) are left as limitations | R1 to R6: iOS Segmented Controls, APG Radio Group, Flutter's SegmentedButton documentation, 4.1.2 | not custom |
| `good-multi` | Nothing: a multi-select `SegmentedButton` whose icon segments are named by `ButtonSegment.tooltip`, in the same container | `SegmentedButton` | none filled: the pressed state ([FL-201](flutter-limitations.md#fl-201)) is left as it is | R1 to R5: iOS Segmented Controls, APG Button, Flutter's SegmentedButton documentation, 4.1.2 | not custom |
| `good-cupertino` | Nothing: a `CupertinoSlidingSegmentedControl` with `disabledChildren`, its children padded to a 48-point target, in the same container | `CupertinoSlidingSegmentedControl` | none filled: the radio role ([FL-680](flutter-limitations.md#fl-680)), the disabled state ([FL-682](flutter-limitations.md#fl-682)) and the radio group's own name ([FL-046](flutter-limitations.md#fl-046)) are left as limitations | R1 to R6: iOS Segmented Controls, APG Radio Group, Flutter's CupertinoSlidingSegmentedControl documentation, 4.1.2 | not custom |

## F18 Rating control

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-slider` | Nothing: a `Slider` with `divisions` and `semanticFormatterCallback`, merged with its text (`MergeSemantics`, through `TestId`), the visible value in `ExcludeSemantics` | `Slider`; Flutter has no rating widget ([FL-690](flutter-limitations.md#fl-690)) | none | R1, R2, R3, R4, R5: Android View: RatingBar Controls, APG Rating Radio Group, APG Slider | not custom |
| `good-radio` | Nothing: `RadioGroup` round a `Text` and five `RadioListTile`s, as F08 `good-group` | `RadioGroup`, `RadioListTile`; no rating widget ([FL-690](flutter-limitations.md#fl-690)) | None filled (`RadioGroup` has no label parameter, [FL-046](flutter-limitations.md#fl-046); the text inside names it) | R1, R2, R3, R4, R5: Android View: RatingBar Controls, APG Rating Radio Group, APG Slider | not custom |

## I01 Focusable and clickable controls

Flagged: `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `ListTile(onTap:)` in a `Card` | `ListTile` | none | R1, R2, R3, R4, R5: Android View: Focusable, Clickable Controls, MDN: Keyboard-navigable JavaScript widgets, Android View, MDN, APG Button, WCAG Understanding 2.5.2 | not custom |
| `good-cupertino` | Focus, Enter, and Space from `FocusableActionDetector`, a focus ring from `onShowFocusHighlight`, and `Semantics(button: true)`, round a `CupertinoListTile` | `CupertinoListTile` | No keyboard focus and no button role ([FL-400](flutter-limitations.md#fl-400)) | R1, R2, R3, R4, R5: Android View: Focusable, Clickable Controls, MDN: Keyboard-navigable JavaScript widgets, Android View, MDN, APG Button, WCAG Understanding 2.5.2 | custom |
| `good-custom` | A card made a button: `GestureDetector(onTap:)` in `Semantics(button: true)` in the same `FocusableActionDetector` | None for a drawn control | none | R1, R2, R3, R4, R5: Android View: Focusable, Clickable Controls, MDN: Keyboard-navigable JavaScript widgets, Android View, MDN, APG Button, WCAG Understanding 2.5.2 | custom |

## I02 Keyboard focus order

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `FocusTraversalGroup` round each column of `CheckboxListTile`s | `FocusTraversalGroup` | none | R1, R2, R4, R5: Android View: Keyboard and Accessibility Focus Order, Android Compose: Keyboard Focus Order, Understanding 2.4.3, Android View, Android Compose, MDN: tabindex, Android View: Arrow Key Focus Order | not custom |
| `good-cupertino` | Each `CupertinoCheckbox` merged with its text and a `GestureDetector`, as in F07 `good-cupertino`; the traversal groups are the framework's | `FocusTraversalGroup`; `CupertinoCheckbox` | none | R1, R2, R4, R5: Android View: Keyboard and Accessibility Focus Order, Android Compose: Keyboard Focus Order, Understanding 2.4.3, Android View, Android Compose, MDN: tabindex, Android View: Arrow Key Focus Order | borderline: The technique's mechanism, `FocusTraversalGroup`, is the framework's; the controls are the hand-assembled checkbox rows of F07 `good-cupertino`, which is borderline itself. |
| `good-ordered` | A number on every control and every element: `OrderedTraversalPolicy` with a `NumericFocusOrder` on each control, and an `OrdinalSortKey` with the same number on each element | `FocusTraversalOrder`, `OrderedTraversalPolicy`, `Semantics.sortKey`, which are used | The keyboard's order and the screen reader's are set by separate widgets ([FL-420](flutter-limitations.md#fl-420)) | R1, R2, R3, R4, R5: Android View: Keyboard and Accessibility Focus Order, Android Compose: Keyboard Focus Order, Understanding 2.4.3, Android View, Android Compose, MDN: tabindex, MDN, Android View: Arrow Key Focus Order | borderline: Every widget is the framework's, used through its documented parameters; but keeping two orders in step by numbering every element by hand is a scheme of the project's own, for [FL-420](flutter-limitations.md#fl-420). |

## I03 Focus management

Flagged: `good-material`, `good-cupertino`, `good-widgets`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | After a removal, focus put on the next trail's button with `FocusNode.requestFocus`, and on iOS a `FocusSemanticEvent` sent one frame after the question's route has gone | `showDialog`, whose route gives focus back when it closes; nothing decides where it goes when the opener is gone | The framework sends the screen reader back after the app's own move ([FL-442](flutter-limitations.md#fl-442)) | R1, R2, R3, R4, R5: iOS: Focus Management, Understanding 2.4.3, F85, Understanding 3.2.1, G107 | custom |
| `good-cupertino` | The focus move of `good-material`, and an `Actions` for Enter on the web round each button of the action sheet | `showCupertinoModalPopup` with a `CupertinoActionSheet` | [FL-442](flutter-limitations.md#fl-442); Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2, R3, R4, R5: iOS: Focus Management, Understanding 2.4.3, F85, Understanding 3.2.1, G107 | custom |
| `good-widgets` | The focus move of `good-material`, in a question drawn by hand in `showGeneralDialog` with `autofocus` on Cancel | `showGeneralDialog` | [FL-442](flutter-limitations.md#fl-442) | R1, R2, R3, R4, R5: iOS: Focus Management, Understanding 2.4.3, F85, Understanding 3.2.1, G107 | custom |

## I04 Keyboard actions and shortcuts

Flagged: `good-on-focus`, `good-turn-off`, `good-remap`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-on-focus` | The keys of a thumbnail strip: a `Shortcuts` mapping Left, Right, Home, End, and F to intents, and `Actions` for them | None: no widget has a strip with keys of its own | none | R1, R2, R3, R4, R5, R6: Android Compose: Keyboard Actions, MDN: Keyboard-navigable JavaScript widgets, APG: Toolbar, WCAG 2.2: 2.1.4, Understanding 2.1.4, WCAG 2.2 glossary, EditableText's documentation on shortcuts and text input | custom |
| `good-turn-off` | A `CallbackShortcuts` for F that a switch turns off; the strip's keys in a `Focus(onKeyEvent:)`; a `Shortcuts` that keeps F for the text field | None | A shortcut above a text field takes its key ([FL-460](flutter-limitations.md#fl-460)); [FL-464](flutter-limitations.md#fl-464) | R1, R2, R3, R4, R5, R6: Android Compose: Keyboard Actions, MDN: Keyboard-navigable JavaScript widgets, APG: Toolbar, WCAG 2.2: 2.1.4, Understanding 2.1.4, WCAG 2.2 glossary, EditableText's documentation on shortcuts and text input | custom |
| `good-remap` | A `CallbackShortcuts` bound to F or to Control+F; the strip's keys in a `CallbackShortcuts` | None | [FL-460](flutter-limitations.md#fl-460); [FL-464](flutter-limitations.md#fl-464) | R1, R2, R3, R4, R5, R6: Android Compose: Keyboard Actions, MDN: Keyboard-navigable JavaScript widgets, APG: Toolbar, WCAG 2.2: 2.1.4, Understanding 2.1.4, WCAG 2.2 glossary, EditableText's documentation on shortcuts and text input | custom |

## I07 Adjustable (increase / decrease)

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `Slider` with `divisions` and `semanticFormatterCallback`, merged with its text (`MergeSemantics`, through `TestId`), the visible value in `ExcludeSemantics` | `Slider` | none | R1, R2, R3, R4, R5, R6, R7: iOS AdjustableAction, Apple accessibilityIncrement(), MDN aria-valuetext, APG Slider | not custom |
| `good-cupertino` | Nothing: a `CupertinoSlider` with `divisions`, merged with its text; `Semantics(value:, increasedValue:, decreasedValue:)` round it adds only words, and the slider keeps its own role and actions, which are the `onIncrease` and `onDecrease` those words' documentation asks for; two `CupertinoButton`s | `CupertinoSlider` | It has no parameter for the words of its value ([FL-691](flutter-limitations.md#fl-691)); it takes no keyboard focus ([FL-120](flutter-limitations.md#fl-120)) and no tap ([FL-121](flutter-limitations.md#fl-121)), which the buttons are for | R1, R2, R3, R4, R5, R6, R7: iOS AdjustableAction, Apple accessibilityIncrement(), MDN aria-valuetext, APG Slider | not custom |

## I08 Dismiss and escape

Flagged: `good-widgets`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `showModalBottomSheet` | `showModalBottomSheet` | none | R1, R2, R3, R4, R5: APG: Dialog, Understanding 2.1.2, iOS: Escape Action, HTML: close requests, WCAG 2.2: 2.1.2, G21 | not custom |
| `good-cupertino` | Nothing: `showCupertinoModalPopup(semanticsDismissible: true)` | `showCupertinoModalPopup` | none | R1, R2, R3, R4, R5: APG: Dialog, Understanding 2.1.2, iOS: Escape Action, HTML: close requests, WCAG 2.2: 2.1.2, G21 | not custom |
| `good-widgets` | Dismissal for layers in an `OverlayEntry`: a `ModalBarrier`, a `FocusScopeNode` that keeps Tab in, an `Actions` for `DismissIntent`, `Semantics(onDismiss:)`, and a `PopScope` for Back | A route (`showModalBottomSheet`, `showDialog`); none for an overlay that is not a route | Nothing closes an overlay that is not a route ([FL-481](flutter-limitations.md#fl-481)) | R1, R2, R3, R4, R5: APG: Dialog, Understanding 2.1.2, iOS: Escape Action, HTML: close requests, WCAG 2.2: 2.1.2, G21 | custom |

## I12 Announcements and live regions

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-live-region` | Nothing: `Semantics(liveRegion: true)` on the message | `Semantics.liveRegion` | none | R1, R2, R3: Android View UX Change Announcements, Android Compose UX Change Announcements, iOS Accessibility Notifications, APG Alert, Android View and Compose, MDN live regions, MDN output | not custom |
| `good-announce` | Nothing is built: `SemanticsService.sendAnnouncement` where `MediaQuery.supportsAnnounceOf` is true, and a live region otherwise, as the `SemanticsService` documentation says | `SemanticsService.sendAnnouncement` | Not supported on Android ([FL-018](flutter-limitations.md#fl-018)), handled as the documentation says | R1, R2, R4: Android View UX Change Announcements, Android Compose UX Change Announcements, iOS Accessibility Notifications, APG Alert, iOS, Android Compose | not custom |
| `good-snackbar` | Nothing: `ScaffoldMessenger.showSnackBar` | `SnackBar` | none | R1, R2: Android View UX Change Announcements, Android Compose UX Change Announcements, iOS Accessibility Notifications, APG Alert | not custom |

## I13 Drag and drop alternatives

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | The row: a `Radio`, a `Text` and a `ReorderableDragStartListener` in a `Row`, with a `GestureDetector` so that a tap on the name chooses the trail. The list, the radio group, the `TextButton`s and the live region are used as documented | `ReorderableListView`, `RadioGroup`, `TextButton`; `RadioListTile` for the row | `RadioListTile` leaves the list's actions on a node with no name ([FL-811](flutter-limitations.md#fl-811)); the list has no button of its own ([FL-810](flutter-limitations.md#fl-810)) | R1, R2, R3, R4, R5, R6: Understanding 2.5.7, G219, Understanding 2.1.1, iOS Drag and Drop, APG: Listbox with rearrangeable options | borderline: As F08 `good-cupertino`: the radio button keeps its own role, state, and keys, but the labelled row is assembled by hand. |
| `good-cupertino` | A `GestureDetector` round each `CupertinoListTile`, so that a tap on the name chooses the trail; a `GlobalKey` on each row; a light `CupertinoTheme` round each `CupertinoRadio`, on a dark page too | `ReorderableList`, `RadioGroup`, `CupertinoRadio`, `CupertinoButton`; Cupertino has no list tile for a radio button | The tile's own `onTap` leaves the radio button without a name ([FL-811](flutter-limitations.md#fl-811)); a row without a `GlobalKey` is built again as it moves ([FL-813](flutter-limitations.md#fl-813)); in dark mode a radio button's `inactiveColor` is painted at 14% to 29% ([FL-817](flutter-limitations.md#fl-817)) | R1, R2, R3, R4, R5, R6: Understanding 2.5.7, G219, Understanding 2.1.1, iOS Drag and Drop, APG: Listbox with rearrangeable options | borderline: As F08 `good-cupertino`: the radio button keeps its own role, state and keys, but the labelled row is put together by hand. The `GlobalKey` and the `CupertinoTheme` are the framework's own, used as documented, and change neither role, state nor keys; using them for [FL-813](flutter-limitations.md#fl-813) and [FL-817](flutter-limitations.md#fl-817) is the project's own choice. |
| `good-widgets` | Nothing: `Draggable`, `DragTarget`, `RadioListTile`, and a `TextButton` beside them | Those widgets | None filled (`Draggable` has no alternative of its own, [FL-812](flutter-limitations.md#fl-812); the button is an ordinary one) | R1, R2, R3, R4, R6: Understanding 2.5.7, G219, Understanding 2.1.1, iOS Drag and Drop, APG: Listbox with rearrangeable options | not custom |

## I14 Scrolling regions

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: a `SingleChildScrollView(primary: true)` as the body of a `Scaffold` | `SingleChildScrollView` | none filled: no scroll view takes focus ([FL-820](flutter-limitations.md#fl-820)), left as it is; `primary` sends the scroll keys to it from the rest of the screen ([FL-821](flutter-limitations.md#fl-821)) | R1: ACT 0ssw9k, iOS Scroll Views, Understanding 2.1.1 | not custom |
| `good-cupertino` | Nothing: the same scroll view in a `CupertinoPageScaffold` | `SingleChildScrollView` | the same | R1: the same | not custom |
| `good-controls-inside` | `focusInView`, a callback of the project's own for the policy's documented `requestFocusCallback`, which gives focus and calls `Scrollable.ensureVisible` with the end and the start policy, twice. The rest is a `SingleChildScrollView` in a `FocusTraversalGroup`, holding text and `TextButton`s given a focus outline through their own `style` | `SingleChildScrollView`, `TextButton` | Tab going out of the box and back as it scrolls ([FL-422](flutter-limitations.md#fl-422)), filled with `FocusTraversalGroup`; Tab leaving focus out of sight after the box was scrolled ([FL-826](flutter-limitations.md#fl-826)), filled with `focusInView`; a faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R1: the same | borderline: Every widget and parameter is the framework's, used as documented; but which policies the callback calls, in which order and how often, is a workaround of the project's own, for [FL-826](flutter-limitations.md#fl-826). |
| `good-sideways-cards` | The same `focusInView`. The rest is `OutlinedButton`s in a sideways `SingleChildScrollView` in a `RawScrollbar(thumbVisibility: true, trackVisibility: true, interactive: true)`, its colours and thickness set with its own parameters | `RawScrollbar`, the base of `Scrollbar` and `CupertinoScrollbar` | Both of those ignore a tap on the track on iOS ([FL-822](flutter-limitations.md#fl-822)), filled by using their base class; Tab leaving focus out of sight after the row was scrolled (FL-826), filled with `focusInView` | R1, R3, R4: ACT 0ssw9k, iOS Horizontal Scroll Views, Understanding 1.4.10 and 2.5.7 | borderline: As `good-controls-inside`. The callback, for [FL-826](flutter-limitations.md#fl-826), is all that is the project's own. |

## I15 Navigation structure

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-navigation-bar` | Nothing: `NavigationBar` in `Scaffold.bottomNavigationBar`, inside `Semantics(container: true, explicitChildNodes: true, role: SemanticsRole.navigation)`; `Semantics(headingLevel: 1)` on the title; `FocusTraversalGroup` round the page. The landmark is a role on a container, not on a control | `NavigationBar` | Tab going to the bar before the page's last controls once the page has scrolled ([FL-422](flutter-limitations.md#fl-422)), filled with `FocusTraversalGroup`; the bar's own gaps are not filled and are limitations ([FL-830](flutter-limitations.md#fl-830), [FL-831](flutter-limitations.md#fl-831), and C07's FL-850 and FL-852) | R1, R2, R6, R7; R3, R4 and R5 in part: WCAG G61, H69 and ARIA11, Compose NavigationBar Layouts, MDN nav, ARIA26, iOS Navigation | not custom |

## I16 Breadcrumb

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `TextButton`, `Text` and `Icon` in a `Wrap`; the landmark and its name given with `Semantics(role: SemanticsRole.navigation, label:)` and the list with `SemanticsRole.list` and `listItem`, as their documentation says. The buttons keep their own role | none ([FL-840](flutter-limitations.md#fl-840)) | A focus tint too faint to see, filled with the button's own `style` ([FL-430](flutter-limitations.md#fl-430)). That the crumbs are no links ([FL-221](flutter-limitations.md#fl-221)) is left as it is | R1, R2, R4, R5, R6: APG Breadcrumb, G65, MDN nav, MDN ol, 2.1.1 | not custom |
| `good-cupertino` | Nothing: the same with `CupertinoButton` | none ([FL-840](flutter-limitations.md#fl-840)) | A default focus ring too faint on a light page, filled with `focusColor` ([FL-431](flutter-limitations.md#fl-431)). Enter on the web ([FL-002](flutter-limitations.md#fl-002)) is left as it is too | R1, R2, R4, R5 (on the web with Space only), R6: APG Breadcrumb, G65, MDN nav, MDN ol, 2.1.1 | not custom |

## S01 Accessible names

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-visible-label` | Nothing: `CheckboxListTile`, `SwitchListTile` | Those tiles | none | R1, R2, R7: iOS Accessibility Label, Android Compose Interactive Control Labels, MDN label, Android Compose | not custom |
| `good-merged-label` | A checkbox and a switch laid out beside their text, merged (`MergeSemantics`), with a `GestureDetector` so that a tap on the text operates the control | `CheckboxListTile`, `SwitchListTile` | none | R1, R2, R7: iOS Accessibility Label, Android Compose Interactive Control Labels, MDN label, Android Compose | borderline: As F07 `good-cupertino`: the merge is what `MergeSemantics` documents, but the labelled row is assembled by hand where `CheckboxListTile` and `SwitchListTile` exist. |
| `good-specific-names` | Nothing: `Text(semanticsLabel:)` | The list tiles | none | R3, R4: iOS Meaningful Accessible Names, iOS Accessibility Label | not custom |
| `good-cupertino` | A `CupertinoSwitch` merged with the text beside it, with a `GestureDetector` on the text | `CupertinoSwitch` in a `CupertinoListTile`, as F09 `good-cupertino` uses it | none | R1, R2, R7: iOS Accessibility Label, Android Compose Interactive Control Labels, MDN label, Android Compose | borderline: As `good-merged-label`: a documented merge, but a labelled row assembled by hand. |

## S02 Informative images

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-image-label` | Nothing: `Image(semanticLabel:)` | `Image` | none | R1, R2, R3: iOS Images, iOS Informative Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img | not custom |
| `good-icon-label` | Nothing: `Icon(semanticLabel:)`, merged with the order's text | `Icon` | none | R5, R6: Android Compose Text Alternatives, iOS Informative Images | not custom |
| `good-group-description` | Nothing: `Semantics(label:)` round `ExcludeSemantics` | `Semantics.label` | none | R7: Android Compose Text Alternatives | not custom |
| `good-chart` | Nothing is built: `Semantics(image: true, label:)` round a `CustomPaint`, which is not interactive | `CustomPaint` with `Semantics` | none | R8: Android Compose Text Alternatives | not custom |

## S03 Decorative images

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-image-excluded` | Nothing: `Image(excludeFromSemantics: true)` | `Image` | none | R1, R2: iOS Decorative Images, iOS Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img, WAI Images Tutorial: Decorative Images, Android Compose and View Text Alternatives | not custom |
| `good-icon-no-label` | Nothing: an `Icon` with no `semanticLabel` | `Icon` | none | R1, R2, R3: iOS Decorative Images, iOS Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img, WAI Images Tutorial: Decorative Images, Android Compose and View Text Alternatives | not custom |
| `good-background-image` | Nothing: a `DecorationImage` | `DecorationImage` | none | R1, R2: iOS Decorative Images, iOS Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img, WAI Images Tutorial: Decorative Images, Android Compose and View Text Alternatives | not custom |
| `good-exclude-semantics` | Nothing: `ExcludeSemantics` round a `CircleAvatar` | `ExcludeSemantics` | none | R1, R6: iOS Decorative Images, iOS Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img, WAI Images Tutorial: Decorative Images | not custom |
| `good-merged-row` | Nothing: an excluded `Image` in a `MergeSemantics` row | `Image`, `MergeSemantics` | none | R1: iOS Decorative Images, iOS Images, Android Compose Text Alternatives, Android View Text Alternatives, MDN img, WAI Images Tutorial: Decorative Images | not custom |

## S04 Functional images

Flagged: `good-cupertino`, `good-custom`, `good-image-regions`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-image-button` | Nothing: `IconButton(tooltip:)` with an excluded `Image` | `IconButton` | none | R1, R2, R4: iOS Functional Images, Android Compose Text Alternatives, Android View Text Alternatives, WAI Images Tutorial: Functional Images, MDN img, WCAG failure F65, WAI Functional Images, WCAG failure F30, iOS Functional Images sample code | not custom |
| `good-icon-label` | Nothing: `IconButton` with `Icon(semanticLabel:)` | `IconButton` | none | R1, R2: iOS Functional Images, Android Compose Text Alternatives, Android View Text Alternatives, WAI Images Tutorial: Functional Images, MDN img, WCAG failure F65, WAI Functional Images, WCAG failure F30 | not custom |
| `good-image-with-text` | Nothing: `TextButton` with an excluded `Image`; `FilledButton.icon` | `TextButton`, `FilledButton.icon` | none | R5: WAI Functional Images, Android Compose and View Text Alternatives | not custom |
| `good-cupertino` | An `Actions` for `ButtonActivateIntent` round the `CupertinoButton`, so that Enter works on the web | `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2: iOS Functional Images, Android Compose Text Alternatives, Android View Text Alternatives, WAI Images Tutorial: Functional Images, MDN img, WCAG failure F65, WAI Functional Images, WCAG failure F30 | custom |
| `good-custom` | A picture made a button: `Semantics(button: true, label:)`, `FocusableActionDetector`, a `GestureDetector`, an excluded `Image`, a focus ring of its own | `IconButton`; none for a drawn control | none | R1, R2, R4: iOS Functional Images, Android Compose Text Alternatives, Android View Text Alternatives, WAI Images Tutorial: Functional Images, MDN img, WCAG failure F65, WAI Functional Images, WCAG failure F30, iOS Functional Images sample code | custom |
| `good-image-regions` | An image map: two `Semantics(button: true, label:)` regions with an `InkWell` each on a transparent `Material`, over an excluded `Image`, each with a focus ring drawn above the picture | None: Flutter has no image map | none | R6: MDN area, MDN map | custom |

## S05 Headings

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-levels` | Nothing: `Semantics(header: true, headingLevel:)` | `Semantics.headingLevel` | none | R1, R2, R4: iOS Headings, Android Compose Heading Semantics, Android View Heading Semantics, MDN heading elements | not custom |
| `good-cupertino` | Nothing: `Semantics(header: true, headingLevel: 3)` as a `CupertinoListSection` header | `CupertinoListSection` | The header is not a heading ([FL-014](flutter-limitations.md#fl-014)), filled with the documented property | R1: iOS Headings, Android Compose Heading Semantics, Android View Heading Semantics | not custom |

## S06 Screen and page titles

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `AppBar(title:)` with `Semantics(headingLevel: 1)` on its text, and `Title(title:)`, in a `MaterialPageRoute` | `AppBar`, `Title` | none | R1, R2, R3, R4: Android Compose Screen and Pane Titles, iOS Page Titles, MDN title, Understanding 2.4.2 | not custom |
| `good-cupertino` | Nothing: `CupertinoNavigationBar(middle:)` with `Semantics(namesRoute: true, headingLevel: 1)` on its text, and `Title(title:)`, in a `CupertinoPageRoute` | `CupertinoNavigationBar`, `Title` | The bar's middle does not name the route ([FL-301](flutter-limitations.md#fl-301)), filled with the documented property | R1, R2, R3, R4: Android Compose Screen and Pane Titles, iOS Page Titles, MDN title, Understanding 2.4.2 | not custom |

## S08 List semantics

Nothing flagged. The list and its items are given the roles that
`SemanticsRole.list` and `SemanticsRole.listItem` document, through
`Semantics(role:)`, the way `headingLevel` gives S05 its headings; the widget
keeps its own role and behaviour, and nothing is built.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-bulleted` | Nothing: `Semantics(role: SemanticsRole.list)` round a `Column`, `Semantics(role: SemanticsRole.listItem)` round each line; the bullet is drawn, not text | `SemanticsRole.list`, `SemanticsRole.listItem` | none | R1, R2: iOS Lists, Android View List Semantics, Android Compose List Semantics, MDN ul | not custom |
| `good-numbered` | Nothing: as `good-bulleted`, each number part of its item's text | `SemanticsRole.list`, `SemanticsRole.listItem` | No ordered list in Flutter: the number is in the text | R1, R2, R4: iOS Lists, Android View List Semantics, MDN ol | not custom |
| `good-material` | Nothing: the roles round a `Column` of `ListTile(onTap:)`, each list item with `explicitChildNodes: true` so that the tile stays a node of its own | `ListTile`, `SemanticsRole.listItem`, `Semantics.explicitChildNodes` | A tile merged into its item is no button on the web ([FL-262](flutter-limitations.md#fl-262)), avoided with the documented parameter | R1, R2, R6: Android Compose ListItem Layouts, Android View List Semantics | not custom |
| `good-cupertino` | Nothing: the roles round a `CupertinoListSection` and each `CupertinoListTile` | `CupertinoListSection`, `CupertinoListTile` | none | R1, R2: iOS Lists, Android View List Semantics | not custom |

## S09 Content grouping

Nothing flagged. `good-named-group` is borderline, as F07's and F09's
`good-group` are.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-merged-facts` | Nothing: `MergeSemantics` round each label and its value | `MergeSemantics` | none | R1, R2: Android View and Android Compose Content Grouping, iOS Combining Focus | not custom |
| `good-cupertino` | Nothing: `MergeSemantics` round each `CupertinoListTile` | `CupertinoListTile`, `MergeSemantics` | A tile's title and subtitle are two elements, filled with `MergeSemantics` | R1, R2: Android View and Android Compose Content Grouping, iOS Combining Focus | not custom |
| `good-named-group` | A named group: `Semantics(container: true, explicitChildNodes: true, label:)` round the buttons, the visible question in `ExcludeSemantics` | None for a named group of controls | none | R3, R4: iOS Grouping Controls, MDN fieldset, H71 | borderline: As F07 `good-group`: only a name, with documented properties, and nothing behaves differently; but it makes a group node, a structure no Flutter widget provides. |
| `good-tap-target` | Nothing: `TextButton.icon`, with a focus outline through its own `style` | `TextButton.icon` | A faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R5: Android View Tap Target Grouping | not custom |

## S10 Content group replacement

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-exclude-semantics` | Nothing: `Semantics(label:, excludeSemantics: true)` round the rating's pieces, the documented property for replacing all child semantics with one node, its label worked out from the shown values; a `TextButton` with a focus outline through its own `style` | `Semantics.excludeSemantics` | A faint focus tint on a `TextButton` ([FL-430](flutter-limitations.md#fl-430)), filled with its `style` | R1, R2, R3: Android View Content Group Replacement, Android Compose Content Group Replacement, Flutter's Semantics.excludeSemantics documentation | not custom |
| `good-hidden-pieces` | Nothing: `MergeSemantics` round `Semantics(label:)`, with each piece in `ExcludeSemantics` | `MergeSemantics`, `ExcludeSemantics` | none | R1, R2: Android Compose Content Group Replacement | not custom |
| `good-stars` | Nothing: `Semantics(label:, excludeSemantics: true)` round star `Icon`s and two texts | `Semantics.excludeSemantics` | none | R1, R2: Android View Content Group Replacement, Android Compose Content Group Replacement | not custom |

## S11 Reading and traversal order

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-columns` | Nothing: `Semantics(container: true, explicitChildNodes: true)` and a `FocusTraversalGroup` round each `Column`, `TextButton`s with a focus outline from their own `style` | `Semantics.container`, `FocusTraversalGroup` | none | R1, R2, R4, R5: iOS Reading Order, Android View Accessibility Reading Order, Android Compose Accessibility Traversal Order, Understanding 1.3.2, Understanding 2.4.3 | not custom |
| `good-sort-keys` | Nothing: `Semantics(container: true, sortKey: OrdinalSortKey(n))` on every part, as the `sortKey` documentation describes ("the position of this node among its siblings") | `Semantics.sortKey`, `OrdinalSortKey` | A part with no key is not sorted with the others ([FL-340](flutter-limitations.md#fl-340)), filled by giving every part its key | R1, R3, R4, R5: iOS Reading Order, iOS Accessibility Sort Priority, Android Compose Accessibility Traversal Order, Understanding 1.3.2, Understanding 2.4.3 | not custom |

## S12 Hiding content from AT

Nothing flagged.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-decoration` | Nothing: `ExcludeSemantics` round each ornament | `ExcludeSemantics` | none | R1, R2: iOS Accessibility Hidden, WAI-ARIA 1.2 aria-hidden | not custom |
| `good-badge` | Nothing: `ExcludeSemantics` round a `Badge` whose count the text beside it says | `ExcludeSemantics`, `Badge` | none | R1, R2, R3: iOS Accessibility Hidden, WAI-ARIA 1.2 aria-hidden | not custom |
| `good-visibility` | Nothing: `Visibility(visible:, maintainState: true)` round the panel, shown and hidden by a `SwitchListTile` | `Visibility` | none | R4, R5: HTML Standard hidden, Visibility documentation | not custom |

## S13 Roles and traits

Flagged: `good-cupertino`, `good-custom-button`, `good-custom-switch`, `good-selected`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-standard` | Nothing: `FilledButton`, `SwitchListTile`, `CheckboxListTile` | Those widgets | none | R2: iOS Accessibility Traits | not custom |
| `good-cupertino` | An `Actions` for Enter on the web round the `CupertinoButton`; the switch merged with its text, with a `GestureDetector` | `CupertinoButton`, `CupertinoSwitch` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R2: iOS Accessibility Traits | custom |
| `good-custom-button` | A button drawn by hand: `Semantics(button: true, enabled: true)` round a `GestureDetector`, with focus, keys, and a focus ring of its own | None for a drawn control | none | R1, R4: iOS Accessibility Traits, WCAG technique ARIA4, WCAG failure F59, MDN: WAI-ARIA roles, Apple: UIAccessibilityTraits, Android: Role, iOS Accessibility Responds To User Interaction | custom |
| `good-custom-switch` | A switch drawn by hand: `Semantics(toggled:, enabled: true)` round a `GestureDetector`, with focus, keys, and a focus ring of its own | None for a drawn control | Dimmed without `enabled` ([FL-033](flutter-limitations.md#fl-033)) | R1, R5: iOS Accessibility Traits, WCAG technique ARIA4, WCAG failure F59, MDN: WAI-ARIA roles, Apple: UIAccessibilityTraits, Android: Role, WCAG 4.1.2 | custom |
| `good-selected` | Three buttons drawn by hand: `Semantics(button: true, enabled: true, selected:)`, with focus, keys, and a focus ring of their own | `SegmentedButton` | none | R1, R5: iOS Accessibility Traits, WCAG technique ARIA4, WCAG failure F59, MDN: WAI-ARIA roles, Apple: UIAccessibilityTraits, Android: Role, WCAG 4.1.2 | custom |

## S14 Values and state descriptions

Flagged: `good-rating`, `good-button-value`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-rating` | A star rating drawn by hand: `Semantics(label:, value:, increasedValue:, decreasedValue:, onIncrease:, onDecrease:)` round stars with no semantics, with the arrow keys from `FocusableActionDetector` | None: Flutter has no rating widget | No name on the web ([FL-028](flutter-limitations.md#fl-028)), not filled | R1, R2, R3, R4: iOS Accessibility Value, Apple: accessibilityValue, MDN: aria-valuetext | custom |
| `good-step` | A step indicator drawn by hand and described with `Semantics(label:, value:)`, its circles in `ExcludeSemantics`; it is not interactive | `Stepper` and the progress indicators (`semanticsValue:`) exist; none for this drawing | none | R1, R2, R3: iOS Accessibility Value, Apple: accessibilityValue, MDN: aria-valuetext | borderline: Like a label on an image, it only describes a drawing with documented properties, and nothing behaves; but it gives a hand-drawn indicator a value, where `Stepper` and the progress indicators have their own. |
| `good-button-value` | A button with three modes drawn by hand: `Semantics(button: true, label:, value:)`, with focus, keys, and a focus ring of its own | None for a drawn control | none | R1, R3: iOS Accessibility Value, Apple: accessibilityValue | custom |
| `good-slider-format` | Nothing: `Slider(semanticFormatterCallback:)`, merged with its text for its name | `Slider` | No name on the web ([FL-028](flutter-limitations.md#fl-028)), not filled | R2, R5, R6: iOS Accessibility Value, MDN: aria-valuetext, Android Compose Custom State Descriptions, Android View Custom State Descriptions, Android: View.setStateDescription | not custom |

## S15 Hints

Flagged: `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-result` | Nothing is built: `Semantics(hint:)` round `FilledButton.icon`, in `MergeSemantics` so that the hint is on the button | `FilledButton.icon` | A hint round a Material button stays on a node of its own ([FL-040](flutter-limitations.md#fl-040)), filled with the documented merge | R1, R2, R3, R4, R5: iOS Accessibility Hint, Apple: accessibilityHint | not custom |
| `good-row` | Nothing: `Semantics(hint:)` round `ListTile(onTap:)` | `ListTile` | none | R1, R2, R3: iOS Accessibility Hint, Apple: accessibilityHint | not custom |
| `good-cupertino` | An `Actions` for Enter on the web round the `CupertinoButton`; the hint itself is `Semantics(hint:)` | `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2, R3: iOS Accessibility Hint, Apple: accessibilityHint | custom |
| `good-custom` | A button drawn by hand: `Semantics(button: true, label:, hint:, onTap:)`, with Enter and Space from `FocusableActionDetector` and a focus ring of its own | None for a drawn control | none | R1, R2, R3: iOS Accessibility Hint, Apple: accessibilityHint | custom |
| `good-field` | Nothing: `Semantics(hint:)` round a `TextField`, and the rule as text | `TextField` | none | R6: iOS Accessibility Hint, MDN: aria-description | not custom |

## S16 Language of page and parts

Nothing flagged. A passage, a phrase, and a control are given their
language with the parameters that document it, `Semantics(localeForSubtree:)`
and `TextSpan(locale:)`; nothing is built, and the widgets keep their own
role and behaviour.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-passage` | Nothing: `Semantics(localeForSubtree: Locale('fr'))` round the passage's `Text` | `Semantics.localeForSubtree` | `Localizations.override`, documented for a part of an app in another locale, sets the whole app's language ([FL-360](flutter-limitations.md#fl-360)) | R2, R4: iOS Language, Android View Text Language Identification, H58 | not custom |
| `good-phrase` | Nothing: `TextSpan(text:, locale: Locale('fr'))` round the phrase in a `Text.rich` | `TextSpan.locale` | none on Android and iOS; nothing on the web ([FL-020](flutter-limitations.md#fl-020)) | R3: Android View Text Language Identification (`LocaleSpan`), iOS Language (an attributed string's language) | not custom |
| `good-language-menu` | Nothing: `Semantics(localeForSubtree:)` round each `ListTile` | `ListTile`, `Semantics.localeForSubtree` | The language set inside the tile is lost ([FL-361](flutter-limitations.md#fl-361)), avoided by setting it round the tile | R2, R5: iOS Language, Android View Text Language Identification, H58 | not custom |

## S17 Text direction and RTL layout

Nothing flagged. The direction comes from the locale, given with
`Localizations.override` and the SDK's own `GlobalMaterialLocalizations`
delegates (flutter_localizations), the way the internationalization guide
describes; the number is a `Text` with its documented `textDirection`. The
widgets keep their own roles and behaviour, and nothing is built.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-locale` | Nothing: `Localizations.override` to Arabic with `GlobalMaterialLocalizations.delegates` round a `Row` of steps and a `Row` of `TextButton`s, each with a focus outline through its own `style`, under a text that says opening it marks the app Arabic (S16's FL-360) | `Localizations`, `GlobalMaterialLocalizations`, `Row`, `TextButton` | A faint focus tint ([FL-430](flutter-limitations.md#fl-430)), filled with the button's `style` | R1, R2, R3: Understanding 1.3.2, Flutter internationalization guide, HTML `dir` | not custom |
| `good-number` | Nothing: the number as its own `Text(textDirection: TextDirection.ltr)` beside the Arabic text, in the same locale | `Text.textDirection` | none | R4: H34, H56, HTML `bdi` | not custom |

## S22 Semantics identifiers for testing

Flagged: `good-cupertino`, `good-custom`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-merged` | `MergeSemantics` round `Semantics(identifier:)` round a `FilledButton`: the project's `TestId`, written out | `Semantics.identifier` | An identifier inside a button strips its name ([FL-007](flutter-limitations.md#fl-007)) or stays on a node of its own ([FL-043](flutter-limitations.md#fl-043)) | R1, R2, R4: iOS Accessibility Identifier, Apple: accessibilityIdentifier, Project rule | borderline: Two documented widgets and nothing that behaves; but the placement is the project's own rule for [FL-007](flutter-limitations.md#fl-007) and [FL-043](flutter-limitations.md#fl-043), the `TestId` that every example uses for its tests. |
| `good-cupertino` | An `Actions` for Enter on the web round the `CupertinoButton` | `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2, R4: iOS Accessibility Identifier, Apple: accessibilityIdentifier, Project rule | custom |
| `good-custom` | A button drawn by hand: `Semantics(button: true, label:, onTap:)`, with focus, keys, and a focus ring of its own | None for a drawn control | none | R1, R2, R4: iOS Accessibility Identifier, Apple: accessibilityIdentifier, Project rule | custom |
| `good-field` | `TestId` round a `TextField` | `Semantics.identifier` | As `good-merged` | R1, R2, R3, R4: iOS Accessibility Identifier, Apple: accessibilityIdentifier, Project rule | borderline: As `good-merged`: the project's `TestId` round a framework widget. |

## V01 Colour contrast

Nothing flagged. Each good example is a framework widget at the theme's
defaults, or with its own documented colour parameters; nothing is built.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: the theme's colours, with `floatingLabelBehavior` and `hintMaxLines`, under a `Theme` with `splashFactory: NoSplash.splashFactory` | `TextField`, `CheckboxListTile`, `OutlinedButton` | Text under 4.5:1 while a mouse button is held on the web ([FL-515](flutter-limitations.md#fl-515)), filled with the theme's own parameter | R1 to R4, R7: iOS SwiftUI: Contrast, Understanding 1.4.3, Understanding 1.4.11 | not custom |
| `good-cupertino` | Nothing: `placeholderStyle`, `decoration`, and `pressedOpacity` with colours from `CupertinoColors.systemGrey`'s high-contrast variants | `CupertinoTextField`, `CupertinoButton` | A faint placeholder ([FL-510](flutter-limitations.md#fl-510)), a faint edge ([FL-511](flutter-limitations.md#fl-511)), text faded while pressed ([FL-514](flutter-limitations.md#fl-514)), each filled with the widget's own parameter | R1 to R4, R7: iOS SwiftUI: Contrast, Understanding 1.4.3, Understanding 1.4.11 | not custom |
| `good-caption` | Nothing: `GridTileBar(backgroundColor:)` | `GridTile`, `GridTileBar` | A caption with no background ([FL-512](flutter-limitations.md#fl-512)) | R1, R5: iOS SwiftUI: Contrast, F83, Understanding 1.4.11 | not custom |
| `good-selection` | Nothing: `RadioListTile` in a `RadioGroup`, under a `Theme` with `splashFactory: NoSplash.splashFactory` | `RadioListTile` | Text under 4.5:1 while a mouse button is held on the web ([FL-515](flutter-limitations.md#fl-515)), filled with the theme's own parameter | R6, R7: Understanding 1.4.1, Understanding 1.4.3 | not custom |

## V02 High contrast preference

Nothing flagged. `good-material` is borderline, and stays as built (the
principal's decision of 2026-12-03; the spec, section 5).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | A `Theme` round the form whose data is chosen by `MediaQuery.highContrastOf`: a scheme from `ColorScheme.fromSeed(contrastLevel: 1.0)` when the platform asks for more contrast, the app's theme otherwise | `MaterialApp(highContrastTheme:, highContrastDarkTheme:)`, which chooses the theme for a whole app; the catalog's `MaterialApp` is shared and sets neither | none | R1, R2, R3, R4, R5: iOS Increase Contrast, `MediaQueryData.highContrast`, Understanding 1.4.3, Understanding 1.4.6 | borderline: Only documented parameters are used (`MediaQuery.highContrastOf`, whose flag "expects the application to adjust its color palette", `Theme`, `ColorScheme.fromSeed(contrastLevel:)`), and nothing behaves differently; but the choice of theme is what `MaterialApp.highContrastTheme` does for a whole app, made by hand round one example because the shared app has no high-contrast theme. |
| `good-cupertino` | Nothing: one `CupertinoDynamicColor.withBrightnessAndContrast` for the field's placeholder and edge, through `placeholderStyle` and `decoration`, which Cupertino resolves against the context | `CupertinoDynamicColor`, `CupertinoTextField` | none | R1, R2, R3, R5: iOS Increase Contrast, `CupertinoDynamicColor.highContrastColor`, Understanding 1.4.3, Understanding 1.4.6 | not custom |

## V03 Dark and light themes

Nothing flagged. Each example's colours come from the theme through the
framework's documented parameters, or are resolved with the documented
method; nothing is built, and the widgets keep their own role and
behaviour.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: two `Text`s, one at the text theme's default and one in `ColorScheme.onSurfaceVariant`, under the app's `MaterialApp(theme:, darkTheme:)` | `Text`, `MaterialApp.darkTheme` | none | R1, R2, R3: Android View Dark Theme, Android Compose Dark and Light Themes, iOS Dark Mode | not custom |
| `good-cupertino` | Nothing: a `CupertinoListTile`, and a `Text` in `CupertinoColors.label.resolveFrom(context)` | `CupertinoListTile`, `CupertinoDynamicColor.resolveFrom` | none | R1, R2, R4: iOS Dark Mode | not custom |
| `good-tinted-image` | Nothing: `Image.memory(color:, colorBlendMode: BlendMode.srcIn)` with the scheme's `onSurface` | `Image.color` | none | R2, R5: iOS Dark Mode, Understanding 1.4.11 | not custom |
| `good-section-theme` | Nothing: a `Theme` whose `ThemeData` takes its `brightness` from `Theme.brightnessOf(context)` | `Theme`, `ThemeData.brightness` | A section's theme of another brightness does not reach its Cupertino widgets ([FL-530](flutter-limitations.md#fl-530)), avoided by keeping the app's brightness | R1, R2, R6: Android View Dark Theme, Flutter's `Theme` documentation | not custom |

## V05 Text scaling

Nothing flagged. Each good example is a framework widget at its defaults,
or with a documented parameter of its own: each `Text` reads the text
scaler from `MediaQuery`, as its documentation says it does. Nothing with
a role, a state, focus, keys, or an announcement is built. The way past a
bar's cap that [FL-550](flutter-limitations.md#fl-550) records (a title's
`Text` given the page's own scaler, or a navigation bar's font sizes computed
from it, read past the bar's clamp) was measured in the probe and the widget
tests and is not built as an example; built, it would be custom.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `Text` at the theme's styles and a `FilledButton`, in a `Column`, at their defaults | `Text`, `FilledButton` | none | R1, R2, R3: iOS Dynamic Type, Android View Text Resizing and Reflow, Understanding 1.4.4 | not custom |
| `good-cupertino` | Nothing built: a `CupertinoListTile` whose title and subtitle are `Text`s with their own `maxLines` | `CupertinoListTile` | The tile cuts its title and subtitle to one line by default ([FL-551](flutter-limitations.md#fl-551)); `Text.maxLines` raises the limit | R1, R3: iOS Dynamic Type, Android View Text Resizing and Reflow | not custom |
| `good-rich` | Nothing: `Text.rich` with a span of its own size | `Text.rich` | none | R1, R4: iOS Dynamic Type, Android View Text Resizing and Reflow | not custom |

## V06 Reflow and adaptive layout

Nothing flagged. Each good example lays out through a framework widget that
takes the width it is given, through its documented parameters, and builds
no role, state, focus, keys, or announcement. The tags of `good-wrap` are
text in an outlined `DecoratedBox`, not Material's `Chip`, which is a
checkbox on the web ([FL-561](flutter-limitations.md#fl-561)): a drawn
border, not a control.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-wrap` | Nothing: the tags in a `Wrap(spacing:, runSpacing:)` | `Wrap` | none | R1, R2: Understanding 1.4.10, iOS: Responsive Layouts | not custom |
| `good-expanded` | Nothing: the line in `Expanded` beside the icon in a `Row` | `Row`, `Expanded` | none | R1, R4: Understanding 1.4.10, iOS: Responsive Layouts, Android View: Text Resizing and Reflow | not custom |
| `good-scrolling-table` | Nothing: a `DataTable` in a `SingleChildScrollView(scrollDirection: Axis.horizontal)`, and two `TextButton`s that move its `ScrollController` | `DataTable`, `SingleChildScrollView`, `ScrollController`, `TextButton` | No scroll view takes keyboard focus ([FL-820](flutter-limitations.md#fl-820)): the buttons call the documented `ScrollController.jumpTo`; a faint focus tint on a `TextButton` ([FL-430](flutter-limitations.md#fl-430)), filled with its `style` | R1, R2: Understanding 1.4.10 (its exception for data tables); R7: WCAG 2.1.1 | not custom |
| `good-navigation-by-width` | Nothing: a `LayoutBuilder` chooses a `NavigationBar` below 600 logical pixels and a `NavigationRail` from 600 | `LayoutBuilder`, `NavigationBar`, `NavigationRail` | none | R1, R3: Android Compose: Adaptive Layouts, Flutter docs: Adaptive and responsive design | not custom |
| `good-text-spacing` | Nothing: a `Text` with no fixed height | `Text` | none | R5, R6: Understanding 1.4.12, Android View: Text Resizing and Reflow | not custom |

## V07 Device orientation

Nothing flagged. The good example sets no orientation, and lays its card
out with a `Flex` whose direction `MediaQuery.orientationOf` chooses; the
semantics container round its text column is FL-420's documented
workaround, `Semantics` through its documented parameters. Nothing with a
role, a state, focus, keys, or an announcement is built.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-follows-device` | Nothing: no `SystemChrome.setPreferredOrientations`; a `Flex` whose `direction` is chosen by `MediaQuery.orientationOf`, the text column in `Semantics(container: true, explicitChildNodes: true)` | `MediaQuery`, `Flex`, `Semantics.container` | Beside a taller picture the framework reads the column's later parts before its first ([FL-420](flutter-limitations.md#fl-420)), filled by the semantics container, as S11 `good-columns` has it | R1 to R5: iOS SwiftUI: Device Orientation, Android View: Device Orientation, Understanding 1.3.4, F97, F100, ACT b33eff | not custom |

## V09 Reduced motion and animation control

Nothing flagged. Each good example is a framework animation stopped
through its own documented parameter (`RepeatingAnimationBuilder.paused`)
and a framework button (`OutlinedButton`) that sets it; the request for
less motion is read as V12's `good-motion` reads it. Nothing with a role,
a state, focus, keys, or an announcement is built.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-pause` | Nothing: a `RepeatingAnimationBuilder` whose `paused` is the user's choice, or the platform's request for less motion until the user chooses; an `OutlinedButton` that sets the choice | `RepeatingAnimationBuilder`, `OutlinedButton`, `MediaQuery`, `WidgetsBindingObserver` | A repeating animation does not stop for the request by itself ([FL-590](flutter-limitations.md#fl-590)), and iOS sets only `reduceMotion` ([FL-502](flutter-limitations.md#fl-502)), both filled with the framework's own parameters | R1, R2, R3, R4: Understanding 2.2.2, Android View: Animation Control, iOS SwiftUI: Reduce Motion, Flutter API: AccessibilityFeatures.reduceMotion | not custom |
| `good-blink` | Nothing: the same, for a light that fades in and out once a second | `RepeatingAnimationBuilder`, `OutlinedButton`, `MediaQuery`, `WidgetsBindingObserver` | As `good-pause` | R1, R2, R3, R4, R5: Understanding 2.2.2, Android View: Animation Control, iOS SwiftUI: Reduce Motion, Flutter API: AccessibilityFeatures.reduceMotion, Understanding 2.3.1 | not custom |

## V12 Detecting accessibility settings

Nothing flagged. Each good example reads a setting through the framework's
documented API, as its documentation says to: `MediaQuery`'s `...Of`
methods, and for the one flag `MediaQueryData` does not carry,
`AccessibilityFeatures.reduceMotion`, read again from
`WidgetsBindingObserver.didChangeAccessibilityFeatures`. Nothing with a role,
a state, focus, keys, or an announcement is built; the lines are plain
text.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-media-query` | Nothing: each setting read with `MediaQuery.boldTextOf` and the other `...Of` methods, shown as text | `MediaQuery` | none | R1, R2, R3: iOS Accessibility Detection, Flutter API: MediaQuery | not custom |
| `good-motion` | Nothing built: `MediaQuery.disableAnimationsOf` or `AccessibilityFeatures.reduceMotion`, read again when `WidgetsBindingObserver.didChangeAccessibilityFeatures` is called, as the framework's own `CupertinoMenuAnchor` reads both | `MediaQuery`, `WidgetsBindingObserver` | `MediaQueryData` has no `reduceMotion`, and iOS's Reduce Motion never sets `disableAnimations` ([FL-502](flutter-limitations.md#fl-502)) | R2, R3, R4: iOS Accessibility Detection, Flutter API: AccessibilityFeatures, WidgetsBindingObserver | not custom |

## V13 Minimum touch target size

Flagged: `good-cupertino`, `good-custom`, `good-inline-link`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: `IconButton.filledTonal` with the theme's `MaterialTapTargetSize.padded` | `IconButton` | None filled (no padding in a desktop browser, [FL-412](flutter-limitations.md#fl-412), is left as it is) | R1, R2, R4: iOS: Touch Target Size, Android View: Minimum Touch Target Size, Android Compose: Minimum Touch Target Size, Android View and Android Compose, iOS, Android Compose | not custom |
| `good-cupertino` | An `Actions` for Enter on the web round each `CupertinoButton`; the size is the button's own `minimumSize` | `CupertinoButton` | Enter on the web ([FL-002](flutter-limitations.md#fl-002)) | R1, R2, R3: iOS: Touch Target Size, Android View: Minimum Touch Target Size, Android Compose: Minimum Touch Target Size, Android View and Android Compose, iOS, Android View, Android Compose | custom |
| `good-custom` | A button drawn by hand: an opaque `GestureDetector` round a 48 by 48 box, in `Semantics(button: true)`, with I01's focus and keys | None for a drawn control | The node can be bigger than the area that takes taps ([FL-410](flutter-limitations.md#fl-410)) | R1, R2, R3: iOS: Touch Target Size, Android View: Minimum Touch Target Size, Android Compose: Minimum Touch Target Size, Android View and Android Compose, iOS, Android View, Android Compose | custom |
| `good-inline-link` | A link in a sentence: `Semantics(link: true)` and an opaque `GestureDetector` in a `WidgetSpan`, with `FocusableActionDetector`, a `semanticsIdentifier` on the text before it, and a sort key | None: a `TextSpan` link takes no focus ([FL-240](flutter-limitations.md#fl-240)), and Flutter has no link widget ([FL-221](flutter-limitations.md#fl-221)) | The link is read after its sentence ([FL-413](flutter-limitations.md#fl-413)) | R5: iOS | custom |

## V14 Focus indicators

Flagged: `good-material`, `good-widgets`.

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | The tile's focus ring: a `Focus` that takes no focus hears the `CheckboxListTile`'s focus change and draws a `DecoratedBox`; the button's ring is its own `ButtonStyle.side` | `CheckboxListTile`, which has no style for a focus ring | A faint focus tint ([FL-430](flutter-limitations.md#fl-430)) | R1, R2, R3, R4: Android View: Custom Focus Indicators, Understanding 2.4.7, Android View and Android Compose: Custom Focus Indicators, Understanding 1.4.11, Android View, Android Compose | custom |
| `good-cupertino` | Nothing: `focusColor` on the `CupertinoSwitch` and the `CupertinoButton` | `CupertinoSwitch`, `CupertinoButton` | A pale default ring ([FL-431](flutter-limitations.md#fl-431)), filled with their own parameter | R1, R2, R3, R4: Android View: Custom Focus Indicators, Understanding 2.4.7, Android View and Android Compose: Custom Focus Indicators, Understanding 1.4.11, Android View, Android Compose | not custom |
| `good-widgets` | A card drawn by hand: focus, Enter, and Space from `FocusableActionDetector`, and its border drawn from `onShowFocusHighlight` | None for a drawn control | none | R1, R2, R3, R4: Android View: Custom Focus Indicators, Understanding 2.4.7, Android View and Android Compose: Custom Focus Indicators, Understanding 1.4.11, Android View, Android Compose | custom |
| `good-notice-below` | Nothing: the notice laid out under the scrolling box, and `TextButton`s with a focused `side` | `SingleChildScrollView`, `TextButton` | none | R5: Understanding 2.4.11, F110, C43 | not custom |
