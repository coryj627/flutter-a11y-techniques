import '../../catalog/technique.dart';
import 'examples.dart';

/// F17 Segmented control.
/// Spec: docs/specs/F17-segmented-control.md.
/// Doc: docs/techniques/F17.md.
final f17SegmentedControl = Technique(
  id: 'F17',
  title: 'Segmented control',
  group: TechniqueGroup.forms,
  summary:
      'A segmented control is a row of segments that sets a value in place: '
      'one of them, as a radio group does, or any of them, as toggle buttons '
      'do. The group is named by its visible label, and each segment has a '
      'name, a role, and its state.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'Pending the probe and the measurements.',
    ),
    AppPlatform.ios: PlatformStatus.limitation(
      'Pending the probe and the measurements.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'Pending the probe and the measurements.',
    ),
  },
  wcag: const [WcagCriterion('4.1.2', 'Name, Role, Value', 'name-role-value')],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Segmented Controls',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SegmentedControls.md',
    ),
    SourceLink(
      'ARIA APG: Radio Group pattern',
      'https://www.w3.org/WAI/ARIA/apg/patterns/radio/',
    ),
    SourceLink(
      'ARIA APG: Button pattern (toggle buttons)',
      'https://www.w3.org/WAI/ARIA/apg/patterns/button/',
    ),
    SourceLink(
      'Flutter API: SegmentedButton',
      'https://api.flutter.dev/flutter/material/SegmentedButton-class.html',
    ),
    SourceLink(
      'Flutter API: ButtonSegment',
      'https://api.flutter.dev/flutter/material/ButtonSegment-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoSlidingSegmentedControl',
      'https://api.flutter.dev/flutter/cupertino/CupertinoSlidingSegmentedControl-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoSegmentedControl',
      'https://api.flutter.dev/flutter/cupertino/CupertinoSegmentedControl-class.html',
    ),
    SourceLink(
      'Flutter API: ToggleButtons',
      'https://api.flutter.dev/flutter/material/ToggleButtons-class.html',
    ),
    SourceLink(
      'Flutter API: Semantics.container',
      'https://api.flutter.dev/flutter/widgets/Semantics/container.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-material',
      title: 'A SegmentedButton for one view, named by its label',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMaterial(),
    ),
    TechniqueExample.good(
      slug: 'good-multi',
      title: 'A SegmentedButton for any of three styles, icons named',
      variant: ExampleVariant.material,
      builder: (_) => const GoodMulti(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'A CupertinoSlidingSegmentedControl for one view',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-icons-unnamed',
      title: 'Icon segments with no names',
      variant: ExampleVariant.material,
      defect:
          'Each segment is an icon with no name: a screen reader says '
          '"button" and nothing says which style it is.',
      builder: (_) => const BadIconsUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-group-unnamed',
      title: 'Segments that no label names',
      variant: ExampleVariant.material,
      defect:
          'The segments are in no group, and "Calendar view" names nothing: '
          'it is a text of its own before them.',
      builder: (_) => const BadGroupUnnamed(),
    ),
    TechniqueExample.bad(
      slug: 'bad-toggle-buttons',
      title: 'ToggleButtons made to keep one view',
      variant: ExampleVariant.material,
      defect:
          'Each segment is a checkbox (a switch on iOS), which says that '
          'several can be chosen, for a choice of one.',
      builder: (_) => const BadToggleButtons(),
    ),
  ],
);
