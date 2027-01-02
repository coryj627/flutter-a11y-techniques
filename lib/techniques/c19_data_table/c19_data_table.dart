import '../../catalog/technique.dart';
import 'examples.dart';

/// C19 Data table. Spec: docs/specs/C19-data-table.md. Doc:
/// docs/techniques/C19.md.
final c19DataTable = Technique(
  id: 'C19',
  title: 'Data table',
  group: TechniqueGroup.components,
  summary:
      'In a data table each value can be told from its column heading and its '
      'row heading, the table has a name, and its controls say what they are '
      'and which row or column they are for.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Nothing says that it is a table: TalkBack gets no rows, no columns and '
      'no headings (limitation FL-024), nor how the table is sorted '
      '(FL-931). In the good examples each value has its headings in words, '
      'and so has the sort.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'The name of the table is a stop of its own, not read with the first '
      'value (limitation FL-320), and nothing says that it is a table '
      '(FL-024). In the good examples each value has its headings in words. '
      'This is from recordings of other techniques: these examples were not '
      'run on iOS yet.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The table, its rows, its cells and its column headings have their '
      'roles. Flutter has no role for a row heading (limitation FL-930), no '
      'way to say how the table is sorted (FL-931) and no name for a table '
      '(FL-933). The good examples say these in words. Measured in '
      'Chromium\'s accessibility tree; VoiceOver was not recorded yet.',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.1', 'Info and Relationships', 'info-and-relationships'),
    WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value'),
  ],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Data Tables',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DataTables.md',
    ),
    SourceLink(
      'Android Compose: List Semantics',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/content/ListSemantics.md',
    ),
    SourceLink(
      'Android View: List Semantics',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/grouping/ListSemantics.md',
    ),
    SourceLink(
      'Android API: CollectionItemInfo',
      'https://developer.android.com/reference/android/view/accessibility/AccessibilityNodeInfo.CollectionItemInfo',
    ),
    SourceLink(
      'W3C WAI: Tables tutorial',
      'https://www.w3.org/WAI/tutorials/tables/',
    ),
    SourceLink(
      'APG: Table pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/table/',
    ),
    SourceLink(
      'APG: Sortable table example',
      'https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/',
    ),
    SourceLink(
      'Understanding 1.3.1 Info and Relationships',
      'https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html',
    ),
    SourceLink(
      'WCAG failure F91: table headers not marked up',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F91',
    ),
    SourceLink(
      'MDN: The table element',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/table',
    ),
    SourceLink(
      'Flutter API: DataTable',
      'https://api.flutter.dev/flutter/material/DataTable-class.html',
    ),
    SourceLink(
      'Flutter API: Table',
      'https://api.flutter.dev/flutter/widgets/Table-class.html',
    ),
    SourceLink(
      'Flutter API: SemanticsRole',
      'https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-data-table',
      title: 'DataTable with headings in words',
      variant: ExampleVariant.material,
      builder: (_) => const GoodDataTable(),
    ),
    TechniqueExample.good(
      slug: 'good-table',
      title: 'Plain Table with marked headings',
      variant: ExampleVariant.widgets,
      builder: (_) => const GoodTable(),
    ),
    TechniqueExample.good(
      slug: 'good-sort-buttons',
      title: 'Headings with sort buttons',
      variant: ExampleVariant.material,
      builder: (_) => const GoodSortButtons(),
    ),
    TechniqueExample.good(
      slug: 'good-checkboxes',
      title: 'Checkboxes named by their row',
      variant: ExampleVariant.material,
      customSolution:
          'A focus ring drawn by hand round each Checkbox, from a Focus '
          'listener and a DecoratedBox, as a checked Checkbox shows keyboard '
          'focus only with a faint tint (FL-430).',
      builder: (_) => const GoodCheckboxes(),
    ),
    TechniqueExample.bad(
      slug: 'bad-values-alone',
      title: 'Values without their headings',
      variant: ExampleVariant.material,
      defect:
          'A screen reader says only the value, "\$2.00", and not what it is '
          'the price of. On Android and iOS it does not say that it is a '
          'price either.',
      builder: (_) => const BadValuesAlone(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-headings',
      title: 'Headings that are only bold',
      variant: ExampleVariant.widgets,
      defect:
          'On the web nothing says that the bold words are column headings, '
          'so a screen reader has none to read with the values.',
      builder: (_) => const BadNoHeadings(),
    ),
    TechniqueExample.bad(
      slug: 'bad-sort-arrow-only',
      title: 'Sort shown by an arrow alone',
      variant: ExampleVariant.material,
      defect:
          'Only the arrow shows which column the table is sorted by, and '
          'which way. A screen reader says neither.',
      builder: (_) => const BadSortArrowOnly(),
    ),
    TechniqueExample.bad(
      slug: 'bad-sort-not-a-button',
      title: 'Sort heading that is not a button',
      variant: ExampleVariant.material,
      defect:
          'Nothing says that a heading can be pressed to sort the table: it '
          'is not a button.',
      builder: (_) => const BadSortNotAButton(),
    ),
    TechniqueExample.bad(
      slug: 'bad-checkboxes-no-name',
      title: 'Checkboxes with no name',
      variant: ExampleVariant.material,
      defect:
          'The checkboxes have no name, so all three sound the same and '
          'nothing says which fruit each is for.',
      builder: (_) => const BadCheckboxesNoName(),
    ),
  ],
);
