import '../../catalog/technique.dart';
import 'examples.dart';

/// F15 Combobox and autocomplete. Spec: docs/specs/F15-combobox-autocomplete.md.
/// Doc: docs/techniques/F15.md.
final f15ComboboxAutocomplete = Technique(
  id: 'F15',
  title: 'Combobox and autocomplete',
  group: TechniqueGroup.forms,
  summary:
      'A combo box is a text field with a list of suggestions: it has a '
      'name, says that it has suggestions and whether they are showing, '
      'says when suggestions appear, and lets the arrow keys move through '
      'them while the screen reader follows, with Enter to choose and '
      'Escape to close. Flutter\'s Autocomplete gives a named field, the '
      'keys, and on iOS an announcement that results were '
      'found; no Flutter widget says it is a combo box, Autocomplete never '
      'says whether its list is open, and the suggestion the arrow keys '
      'reach is not conveyed.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'The field is a plain text field: nothing in it says it offers '
      'suggestions (FL-660). Autocomplete has no expanded state (FL-661); '
      'the DropdownMenu has one, "collapsed" and "fully expanded". The '
      'suggestion the arrow keys reach is not conveyed (FL-662). Nothing '
      'says how many suggestions there are; for Autocomplete TalkBack says '
      'only the letters typed (FL-663, FL-018), and for the DropdownMenu '
      'it reads the suggestions once, as the list opens, and nothing as '
      'it narrows or empties (FL-663). Back leaves the screen with the list open (FL-481), and '
      'after a choice TalkBack goes to Back (FL-668). The DropdownMenu '
      'gives focus up on Enter (FL-461).',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'The field is a plain text field (FL-660). Autocomplete says nothing '
      'about its list being open (FL-661); the DropdownMenu says '
      '"Collapsed" in a hint. Autocomplete announces "Search results '
      'found" and "No results found", never how many, and the '
      'DropdownMenu nothing: VoiceOver says only the letters typed '
      '(FL-663). The suggestion the arrow keys reach '
      'is not conveyed (FL-662), and after a choice VoiceOver goes to '
      'Back (FL-668). The DropdownMenu gives focus up on Enter (FL-461).',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The field is an input with no combobox role, aria-haspopup or '
      'aria-autocomplete (FL-660) and no aria-expanded, even for the '
      'DropdownMenu (FL-661, FL-665). No aria-activedescendant follows '
      'the arrow keys (FL-662). Autocomplete writes "Search results '
      'found" and "No results found" to a live region, never how many, '
      'and VoiceOver in Chromium read neither; the DropdownMenu sends '
      'nothing (FL-663). After Enter the browser\'s focus '
      'leaves the field (FL-664), and the browser\'s Back leaves the '
      'screen with the list open (FL-481).',
    ),
  },
  wcag: const [
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
    WcagCriterion('4.1.3', 'Status Messages', 'status-messages'),
  ],
  sources: const [
    SourceLink(
      'ARIA Authoring Practices Guide: Combobox pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/combobox/',
    ),
    SourceLink(
      'iOS SwiftUI: Search Suggestions',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SearchSuggestions.md',
    ),
    SourceLink(
      'Android Views: Autocomplete input controls',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutocompleteInputControls.md',
    ),
    SourceLink(
      'Android Compose: Exposed dropdown menus',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/ExposedDropdownMenus.md',
    ),
    SourceLink(
      'MDN: <datalist>',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/datalist',
    ),
    SourceLink(
      'Flutter API: Autocomplete',
      'https://api.flutter.dev/flutter/material/Autocomplete-class.html',
    ),
    SourceLink(
      'Flutter API: DropdownMenu',
      'https://api.flutter.dev/flutter/material/DropdownMenu-class.html',
    ),
    SourceLink(
      'Flutter API: TextField.onEditingComplete',
      'https://api.flutter.dev/flutter/material/TextField/onEditingComplete.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-autocomplete',
      title: 'Autocomplete with a labelled field',
      variant: ExampleVariant.material,
      builder: (_) => const GoodAutocomplete(),
    ),
    TechniqueExample.good(
      slug: 'good-dropdown-menu',
      title: 'DropdownMenu that filters as you type',
      variant: ExampleVariant.material,
      builder: (_) => const GoodDropdownMenu(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-label',
      title: 'Autocomplete with text above it and no label',
      variant: ExampleVariant.material,
      defect:
          'The field has no name: a screen reader says only that it is a '
          'text field, and "Destination", the text above it, is read as '
          'text of its own.',
      builder: (_) => const BadNoLabel(),
    ),
  ],
);
