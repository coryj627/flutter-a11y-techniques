import '../../catalog/technique.dart';
import 'examples.dart';

/// F04 Autofill and input purpose.
/// Spec: docs/specs/F04-autofill-input-purpose.md.
/// Doc: docs/techniques/F04.md.
final f04AutofillInputPurpose = Technique(
  id: 'F04',
  title: 'Autofill and input purpose',
  group: TechniqueGroup.forms,
  summary:
      'A field that collects information about the user, such as a name, an '
      'address, an email address, or a new password, names that purpose with '
      'an autofill hint, and fields that belong together are one autofill '
      'group, so that the platform can tell what each field is for and offer '
      'to fill it in.',
  platforms: const {
    AppPlatform.android: PlatformStatus.applies(),
    AppPlatform.ios: PlatformStatus.applies(
      note:
          'Each hint becomes the text content type of the view iOS edits, '
          'which a probe with a temporary native hook read for every hint '
          'used here. No test in the suite can read a content type: the '
          'iOS tests see only the Passwords button iOS adds above the '
          'keyboard for a password field, so the purpose is not verified by '
          'the suite.',
    ),
    AppPlatform.web: PlatformStatus.limitation(
      'The hints do not reach the page: every field that is not obscured '
      'has autocomplete="off" whatever its hint, except an email field, '
      'which has "email" from its keyboard type (limitation FL-161). A new '
      'password gets "new-password" only once it has been focused. The '
      'city and state hints would not be tokens even if they arrived '
      '(limitation FL-600), and an autofill group gives the page no form '
      '(limitation FL-601). There is no workaround in the SDK.',
    ),
  },
  wcag: const [
    WcagCriterion('1.3.5', 'Identify Input Purpose', 'identify-input-purpose'),
  ],
  sources: const [
    SourceLink(
      'Android View: Autofill Input Fields',
      'https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutofillInputFields.md',
    ),
    SourceLink(
      'Android Compose: Autofill Controls',
      'https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/AutofillControls.md',
    ),
    SourceLink(
      'MDN: The autocomplete attribute',
      'https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete',
    ),
    SourceLink(
      'WCAG: Understanding 1.3.5 Identify Input Purpose',
      'https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html',
    ),
    SourceLink(
      'WCAG: H98 Using HTML autocomplete attributes',
      'https://www.w3.org/WAI/WCAG22/Techniques/html/H98',
    ),
    SourceLink(
      'WCAG: F107 Incorrect autocomplete attribute values',
      'https://www.w3.org/WAI/WCAG22/Techniques/failures/F107',
    ),
    SourceLink(
      'Flutter API: TextField.autofillHints',
      'https://api.flutter.dev/flutter/material/TextField/autofillHints.html',
    ),
    SourceLink(
      'Flutter API: AutofillHints',
      'https://api.flutter.dev/flutter/services/AutofillHints-class.html',
    ),
    SourceLink(
      'Flutter API: AutofillGroup',
      'https://api.flutter.dev/flutter/widgets/AutofillGroup-class.html',
    ),
    SourceLink(
      'Flutter API: TextInput.finishAutofillContext',
      'https://api.flutter.dev/flutter/services/TextInput/finishAutofillContext.html',
    ),
  ],
  examples: [
    TechniqueExample.good(
      slug: 'good-address',
      title: 'Address fields with their purposes, in one autofill group',
      variant: ExampleVariant.material,
      builder: (_) => const GoodAddress(),
    ),
    TechniqueExample.good(
      slug: 'good-new-account',
      title: 'New account: email and new password, saved together',
      variant: ExampleVariant.material,
      builder: (_) => const GoodNewAccount(),
    ),
    TechniqueExample.good(
      slug: 'good-one-time-code',
      title: 'One-time code',
      variant: ExampleVariant.material,
      builder: (_) => const GoodOneTimeCode(),
    ),
    TechniqueExample.good(
      slug: 'good-cupertino',
      title: 'Cupertino name fields with their purposes',
      variant: ExampleVariant.cupertino,
      builder: (_) => const GoodCupertino(),
    ),
    TechniqueExample.bad(
      slug: 'bad-autofill-off',
      title: 'Postal code with autofill turned off',
      variant: ExampleVariant.material,
      defect:
          'Nothing says that the field holds the user\'s postal code, and the '
          'platform cannot offer to fill it in.',
      builder: (_) => const BadAutofillOff(),
    ),
    TechniqueExample.bad(
      slug: 'bad-wrong-hint',
      title: 'Family name with the full name hint',
      variant: ExampleVariant.material,
      defect:
          'The field says it holds the user\'s full name, so the platform '
          'offers the whole name for a family name.',
      builder: (_) => const BadWrongHint(),
    ),
    TechniqueExample.bad(
      slug: 'bad-no-group',
      title: 'New account fields with no autofill group',
      variant: ExampleVariant.material,
      defect:
          'The platform is told about one field at a time, so it cannot offer '
          'to fill or save the email and the new password together.',
      builder: (_) => const BadNoGroup(),
    ),
  ],
);
