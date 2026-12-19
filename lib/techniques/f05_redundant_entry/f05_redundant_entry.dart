import '../../catalog/technique.dart';
import 'examples.dart';

/// F05 Redundant entry.
/// Spec: docs/specs/F05-redundant-entry.md.
/// Doc: docs/techniques/F05.md.
final f05RedundantEntry = Technique(
  id: 'F05',
  title: 'Redundant entry',
  group: TechniqueGroup.forms,
  summary:
      'Information the user has already entered in a process is not asked '
      'for again from nothing: a later step starts with it filled in, or '
      'offers it to pick, such as a "billing address same as shipping '
      'address" checkbox. What is filled in is the field\'s own value, read '
      'with the field\'s name and editable.',
  platforms: const {
    AppPlatform.android: PlatformStatus.limitation(
      'The value carried forward is the field\'s own value, but TalkBack '
      'reads a field that has a value without its label, so a user who '
      'meets a field the app has filled in hears the value and not which '
      'field it is in (limitation FL-015). There is no workaround in the '
      'SDK.',
    ),
    AppPlatform.ios: PlatformStatus.applies(),
    AppPlatform.web: PlatformStatus.limitation(
      'A value the app fills in is not in the page until the field is '
      'focused: the field\'s input is empty, and so is the browser\'s '
      'accessibility tree, so a screen reader that reads the page without '
      'moving focus finds the field empty (limitation FL-632, recorded in F12). Focus, from '
      'Tab or a screen reader\'s cursor, puts the value there, but too late '
      'for VoiceOver in Chromium, which reads the field empty as its cursor '
      'first lands on it. There is no workaround in the SDK.',
    ),
  },
  wcag: const [WcagCriterion('3.3.7', 'Redundant Entry', 'redundant-entry')],
  sources: const [
    SourceLink(
      'iOS SwiftUI: Redundant Entry',
      'https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/RedundantEntry.md',
    ),
    SourceLink(
      'Android View: Autofill Input Fields (Supply known application data)',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutofillInputFields.md',
    ),
    SourceLink(
      'Android Compose: Autofill Controls (Supply known application data)',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/AutofillControls.md',
    ),
    SourceLink(
      'WCAG: Understanding 3.3.7 Redundant Entry',
      'https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html',
    ),
    SourceLink(
      'WCAG: G221 Provide data from a previous step in a process',
      'https://www.w3.org/WAI/WCAG22/Techniques/general/G221',
    ),
    SourceLink(
      'Flutter API: TextFormField.initialValue',
      'https://api.flutter.dev/flutter/material/TextFormField/TextFormField.html',
    ),
    SourceLink(
      'Flutter API: TextEditingController',
      'https://api.flutter.dev/flutter/widgets/TextEditingController-class.html',
    ),
    SourceLink(
      'Flutter API: CheckboxListTile',
      'https://api.flutter.dev/flutter/material/CheckboxListTile-class.html',
    ),
    SourceLink(
      'Flutter API: CupertinoSwitch',
      'https://api.flutter.dev/flutter/cupertino/CupertinoSwitch-class.html',
    ),
    SourceLink(
      'Flutter API: Navigator.push',
      'https://api.flutter.dev/flutter/widgets/Navigator/push.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-same-as-shipping',
      title: 'Billing address same as shipping address',
      variant: ExampleVariant.material,
      builder: (_) => const GoodSameAsShipping(),
    ),
    TechniqueExample.good(
      slug: 'good-steps',
      title: 'Second step starts with the order number',
      variant: ExampleVariant.material,
      builder: (_) => const GoodSteps(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino billing address same as shipping',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-asks-again',
      title: 'Second step asks again for the order number',
      variant: ExampleVariant.material,
      defect:
          'The second step asks for the order number entered in the first '
          'step with an empty field and nothing to pick it from, so the user '
          'has to remember it and type it again.',
      builder: (_) => const BadAsksAgain(),
    ),
  ],
);
