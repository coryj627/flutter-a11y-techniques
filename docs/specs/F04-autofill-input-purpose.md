# Spec: F04 Autofill and input purpose

Status: Draft 1 (2026-12-18), written with the build. Wave 6. Flutter
pin: 3.47.5.

A field that collects information about the user tells the platform what
that information is, so that the platform can fill it in and assistive
technology can identify it. This is WCAG 1.3.5. In Flutter the purpose is
`autofillHints` on `TextField`, `TextFormField`, `CupertinoTextField`, and
`EditableText`, with the strings in `AutofillHints`; fields that belong
together are one `AutofillGroup`; and `TextInput.finishAutofillContext`
tells the platform that a form is done, so that it can offer to save what
was typed.

[F03 Keyboard types](F03-keyboard-types.md) already sets hints on a name,
an email address, a phone number, and a sign-in form (username and
password in an `AutofillGroup`), and has `bad-no-purpose`, a field with no
hint. This spec does not rebuild them. It covers what F03 left out: an
address, a new account (email and new password, finished and saved
together), a one-time code, autofill turned off, a wrong hint (F107), and
fields that belong together with no group. A field's label is
[F01](F01-text-fields.md); its keyboard is F03; its error messages are
[F06](F06-error-identification.md). Filling a field from what the user
entered earlier in the same process (WCAG 3.3.7) is F05 Redundant entry.

## 1. Rule

A field that collects information about the user that is one of WCAG's
[input purposes](https://www.w3.org/TR/WCAG22/#input-purposes) names that
purpose with an autofill hint that matches what the field collects.
Fields that are filled in together, such as an address or a new account,
are one autofill group, and a form that creates something the platform
could save tells it when the form is done.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies, with a note | Limitation |

- **Android.** Each hint is given to the autofill framework as the hints
  of the field's node in the autofill structure, translated to Android's
  own (`personName`, `postalCode`, `newPassword`, `smsOTPCode`, and so
  on). An instrumented test asks the FlutterView for that structure in
  the app's process, as the framework does, for every field (section 7).
- **iOS.** The first hint becomes the text content type of the view iOS
  edits for the field. A probe with a temporary native hook read it for
  every hint used here (section 7). No XCUITest query reads a content
  type and the app exposes none, so the suite verifies only what iOS
  shows for a password form: the offer of a strong password for a new
  account's password in a group, and the "Passwords" button for one
  alone. The catalog says "applies" with that note; whether the owner
  wants "not verified" instead is an open question for review.
- **Web.** The hints do not reach the page
  ([FL-161](../flutter-limitations.md#fl-161)): every field that is not
  obscured has `autocomplete="off"` whatever its hint, except one with the
  email keyboard type, which has "email". A new password gets
  "new-password" only once it has been focused. The token is written as
  the `<input>`'s `name` and `id` only. And an `AutofillGroup` gives the
  page no form ([FL-600](../flutter-limitations.md#fl-600)). No SDK API
  sets `autocomplete`, so the web is a limitation.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.5 Identify Input Purpose](https://www.w3.org/TR/WCAG22/#identify-input-purpose) (AA) | "The purpose of each input field collecting information about the user can be programmatically determined" when the field serves one of the input purposes and the content is "implemented using technologies with support for identifying the expected meaning for form input data" |

How 1.3.5 is applied here, from the
[Understanding document](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html):

- **Information about the user only**, and only the listed purposes. An
  address, a name, an email address, and a new password are on the list.
  A one-time code is not: `good-one-time-code` shows a hint 1.3.5 does
  not require (it helps a person who cannot copy a code by hand, which is
  3.3.8 Accessible Authentication's concern, not this technique's).
- **The purpose, not a guess.** On the web the sufficient technique is
  [H98](https://www.w3.org/WAI/WCAG22/Techniques/html/H98), an
  `autocomplete` token matching the purpose; the failure is
  [F107](https://www.w3.org/WAI/WCAG22/Techniques/failures/F107), a token
  that does not match. `autocomplete="off"` names no purpose, and a
  browser's guess from `name` is not a programmatic determination.
- **Technologies with support.** For Android and iOS,
  [WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/#identify-input-purpose)
  applies 1.3.5 as written to software whose technology has attributes
  for the meaning of a field. Android's autofill hints and iOS's text
  content types are those attributes; Flutter's `autofillHints` maps to
  both.
- **A group is not required.** 1.3.5 asks for each field's purpose.
  `bad-no-group` fails no criterion as written (section 5).

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | A field that collects information about the user names its purpose for autofill, with a hint the platform defines | [Android View: Autofill Input Fields](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutofillInputFields.md) (`android:autofillHints`, with `inputType`, "necessary to fulfill" 1.3.5), [Android Compose: Autofill Controls](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/AutofillControls.md) (`semantics { contentType = ... }`), [MDN: autocomplete](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete), [H98](https://www.w3.org/WAI/WCAG22/Techniques/html/H98) |
| R2 | The hint matches what the field collects | [F107](https://www.w3.org/WAI/WCAG22/Techniques/failures/F107), [Understanding 1.3.5](https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html) |
| R3 | An address is filled with a hint per part: name, street, city, region, postal code | Android View: Autofill Input Fields (its app's address form: `personName`, `streetAddress`, `addressLocality`, `addressRegion`, `postalCode`), MDN: autocomplete (`address-level2`, `address-level1`, `postal-code`) |
| R4 | Fields filled together are one form, and a finished form is committed, so the service can save what was typed | Android Compose: Autofill Controls (`LocalAutofillManager.commit()` on submit), MDN: autocomplete (a browser may need a `<form>` to offer to fill or save) |
| R5 | A field the user should be able to fill does not turn autofill off | MDN: autocomplete (`off`), H98 |

The iOS reference has no autofill document. Both Android references also
describe filling a field from data the app already has (WCAG 3.3.7),
which is F05's.

Flutter references for the mechanisms used:

- [`TextField.autofillHints`](https://api.flutter.dev/flutter/material/TextField/autofillHints.html), whose documentation says `null` turns autofill off on Android and the web, and that a hint with no platform value can be given as a different string per platform
- [`AutofillHints`](https://api.flutter.dev/flutter/services/AutofillHints-class.html), each constant documented with the value it becomes on each platform, or "used as-is"
- [`AutofillGroup`](https://api.flutter.dev/flutter/widgets/AutofillGroup-class.html) and [`TextInput.finishAutofillContext`](https://api.flutter.dev/flutter/services/TextInput/finishAutofillContext.html)
- [`CupertinoTextField`](https://api.flutter.dev/flutter/cupertino/CupertinoTextField-class.html), which takes the same parameters

Comparison bar: an `<input>` with the `autocomplete` token MDN gives for
its data, inside a `<form>`.

## 5. Examples

Every example ends with a count of changes to its fields, so a person or a
test can tell that typing reached them.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-address` | Material | Full name, street address, city, state or region, and postal code, in one autofill group | `AutofillGroup` round five `TextField(autofillHints:)`: `name`, `fullStreetAddress`, `addressCity`, `addressState`, `postalCode`; on the web the city and the state are given the HTML tokens `address-level2` and `address-level1`, as the `autofillHints` documentation advises for a hint with no web value | R1, R3, R4 |
| `good-new-account` | Material | Email and new password in one group, and Create account, which tells the platform the form is done | `AutofillGroup`; `AutofillHints.email` with the email keyboard, `AutofillHints.newPassword` with `obscureText`; `TextInput.finishAutofillContext()` on the button | R1, R4 |
| `good-one-time-code` | Material | A verification code | `TextField(autofillHints: [AutofillHints.oneTimeCode], keyboardType: TextInputType.number)` | R1 (not required by 1.3.5) |
| `good-cupertino` | Cupertino | Given name and family name in a form section, one group | `AutofillGroup` round `CupertinoTextField.borderless(autofillHints:)` with `Semantics(label:)` and the visible label in `ExcludeSemantics` ([FL-016](../flutter-limitations.md#fl-016)) | R1, R4 |

No widgets-layer example: a field on `EditableText` alone cannot be
focused by a tap (F03, fixture 11), and `AutofillGroup`, the widgets
layer's part, is in the Material and Cupertino examples.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-autofill-off` | A postal code with `autofillHints: null`, which turns autofill off: the field sends the platform no autofill configuration at all | R1, R5 | 1.3.5 on Android and iOS. On the web the good example fails it too (FL-161) |
| `bad-wrong-hint` | A family name field with `AutofillHints.name`, the full name's hint | R2 | 1.3.5 on Android and iOS (F107's failure, as the platform's attribute). On the web the good example fails it too (FL-161) |
| `bad-no-group` | Email and new password, each with its hint, with no `AutofillGroup`: the platform is told about one field at a time. Seen on Android (one entry, one autofill session per field) and on iOS (no strong-password offer for the new password); not on the web, where a group changes nothing (FL-600) | R4 | None as written: each field names its purpose. It is the defect the Android Compose reference's `commit()` and MDN's form note are about |

Not built, with the reason:

- **A field with no hint.** F03's `bad-no-purpose`.
- **A sign-in form.** F03's `good-sign-in`.
- **Saving a new account through a real autofill service or password
  manager.** Not driven: no service may be left configured on the shared
  devices, and no credential is saved. `finishAutofillContext` is
  asserted as the call the app makes.
- **A card number or other payment field.** Not one of WCAG's input
  purposes' examples here, and nothing the address and account examples
  do not show.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Every field: one text field node with its label, identifier, semantics input type, and obscured flag, before and while editing; what it sends the platform when editing starts (`TextInput.setClient`): its hints, obscured, and the hints of every field of its group, or no group. Typing is counted; Tab reaches every field. `good-new-account`: Create account calls `TextInput.finishAutofillContext(true)`; leaving `good-address` finishes it too, as `AutofillGroup` does by default. Guidelines in light and dark, and 200% text at 320 by 640. Bad: no autofill configuration (with good-address's postal code as the control); `name` on a family name; no group |
| L3 web | Every field: role `textbox`, its name, and `type`, `inputmode`, `autocomplete`, `name`, `id` before editing, while editing, after typing, and after leaving (FL-161 on every field, written to fail when a hint reaches `autocomplete`); Tab order; Enter on a Next field moves on; every token written is one the browser knows, with the untranslated `addressCity` as the control; no `<form>` and no other input for any group (FL-600), with a plain HTML form as the control. What is typed into the password reaches its input, which is `type="password"` |
| L3 Android | Every field: `EditText`, editable, its label as hint text, the password flag. While editing: the hints given to the autofill framework, translated, and the group's other fields, or none; nothing before editing. The FlutterView is important for autofill. `bad-autofill-off`: no entry at all, with good-address's postal code as the control in the same launch. `bad-no-group`: each field alone, with good-new-account's two fields as the control. Create account acts |
| L3 iOS | Every field: a text field with its label; while editing, the field's type (a secure text field for the password, FL-042) and what iOS shows: the keyboard, or for `good-new-account`'s new password the offer of a strong password in its place; the "Passwords" button above the keyboard only for `bad-no-group`'s new password, which gets no offer, its defect, with `good-new-account` as the control. Typing is counted in every field but the passwords. Create account acts. The content type itself is not readable (section 7) |
| L4 TalkBack | Every field on arrival, whole utterances |
| L4 VoiceOver iOS | Every utterance between the "Example" heading and the change count |
| L4 VoiceOver web | Every stop from the first move after Back, the page's heading to the change count, in Chromium and WebKit, each exactly its phrase; VoiceOver's help is taken out only on the kind of stop it was heard on (field, password, button, text, and a group's with "end of group"); after the count only the count, its help, or one "end of group" with a group's help. A phrase new in the read before a move came after the last window and is kept with the stop VoiceOver is on, marked late; it may only be that stop's help. A wrong walk is held as soon as the phrase or the completed stop that makes it wrong is observed, before the next await, and stays wrong whatever follows; a stop on text that caught only its help, or a notification, makes a walk otherwise right incomplete. `tool/test_voiceover_web_f04.py` runs the real walk against a stand-in, failing each of its awaits in turn, and feeds the records to `tool/voiceover_web.py` |

A field's purpose is not heard: the screen readers read the bad examples
as they read the good ones, and the screen reader layers record that.

## 7. What the build found (Flutter 3.47.5)

### The probe

`docs/evidence/probes/f04/README.md` has the fixture (24 fields, inside
and outside two groups), the method on each platform, and the raw output.

### Web

- FL-161 holds for every hint tried: `autocomplete="off"` before, while,
  after typing, and after leaving, except the email field ("email", from
  its keyboard type) and the obscured ones ("new-password" from the first
  focus on). The first hint's token is written as `name` and `id` while
  the field is edited, and stays.
- `addressCity` and `addressState` have no web value and are written as
  they are; a browser does not take them as tokens (a plain `<input>`
  given them reads back ""). `good-address` gives the web
  `address-level2` and `address-level1` instead, as the `autofillHints`
  documentation advises for a hint a platform does not define. That
  reaches `name` and `id`, but not `autocomplete` (FL-161). Since the
  documentation names that way round the gap, it is not a limitation of
  its own.
- An `AutofillGroup` gives the page no `<form>` and no input for the
  group's other fields (FL-600): the engine's form is placed only when the
  semantics tree is off. So `good-new-account` and `bad-no-group` are the
  same page.
- Two fields with the same hint have the same `id` once both are edited.
- Chromium's accessibility tree carries no autocomplete property, even
  for plain HTML, so the DOM attribute is what the spec reads.

### Android

- The FlutterView is important for autofill and gives the autofill
  framework a virtual child per field only while a field is edited: the
  field, and every field of its group, the others 1 by 1 pixel. Nothing
  before. A native `EditText` gives its hints at any time; for the
  framework, which asks when editing starts, that comes to the same.
- Every hint of a field is given, translated (`personName`,
  `streetAddress`, `addressLocality`, `addressRegion`, `postalCode`,
  `emailAddress`, `newPassword`, `smsOTPCode`, `personGivenName`,
  `personFamilyName`). `streetAddressLine1`, `streetAddressLine2`, and
  `streetAddressLevel2` are passed as they are; F04's examples do not use
  them.
- `autofillHints: null` gives no entry at all; an empty list gives an
  entry with no hints.
- `dumpsys autofill`'s session history, kept by the system outside the
  app, agrees: one session for a whole group, one for each field in no
  group, none for a field with autofill off. Google's autofill service was
  the emulator's default, not enabled for the app; it was left as found.
- `F04AutofillInputPurposeTest` asserts the structure for every field; it
  does not read `dumpsys autofill`, whose history depends on the device's
  autofill service.

### iOS

- While a field is edited, the view iOS edits for it has the first hint
  as its text content type: `name`, `street-address`, `address-level2`,
  `address-level1`, `postal-code`, `given-name`, `family-name`,
  `one-time-code`, `email`, `new-password` (probe, `ios.txt`). Only the
  first hint counts, as the `autofillHints` documentation says.
- A hint with no iOS value is passed as it is and is then no content type
  iOS defines: `birthday` (iOS's is `bday`), `newUsername`,
  `streetAddressLevel2`. The documented way round, a different string per
  platform, applies; F04's examples do not need it on iOS.
- `autofillHints: null` gives the content type `""`; an empty list leaves
  iOS's default, `nil`. Neither names a purpose.
- A group with a password gives iOS a view for every field of the group,
  each with its content type (the engine's autofill context for password
  forms); a group with none, such as the address, gives only the field
  being edited. So on iOS `AutofillGroup` matters only for password forms.
- What iOS shows outside the app (probe, round 2, `ios_round2.txt`):
  editing `good-new-account`'s new password, in a group with the email,
  iOS offers "Use Strong Password?" with "Fill Strong Password", in place
  of the keyboard; editing `bad-no-group`'s new password, alone, it shows
  the keyboard with only the "Passwords" button above it. The email gets
  neither in either example. That is the one difference between a good
  and a bad example that XCUITest can see, and the iOS test asserts it on
  every field. The offer was never tapped, and nothing was typed into a
  password field on iOS.
- No XCUITest query reads a content type, so `bad-autofill-off` and
  `bad-wrong-hint` look like good fields to the suite; the probe read
  `""` and `name` for them by source and by the hook's readings of the
  same hints (p18, p13).

### The screen readers

No screen reader says anything about a field's purpose. TalkBack reads
each field as "<label> / Edit box" with its hint, and a password with
"password." before the role; VoiceOver on iOS reads "<label> Text field
Double tap to edit."; VoiceOver on the web reads "<label> edit text", or
"secure text field" for a password, in Chromium and WebKit. The bad
examples read exactly as the good ones. On the web VoiceOver follows a
field's own speech at once with its help message, which is then its last
phrase, so the web spec also reads Guidepup's record of each move, as
F03's walk does.

## 8. What is handed on

- F05 Redundant entry (3.3.7): both Android references pair 1.3.5 with
  filling a field from data the app already has (copying a billing
  address to shipping). F05 can reuse `AutofillGroup`, the hints, and the
  layer tests here; it should not type into a new password inside a group
  on iOS, which brings up the strong-password offer, nor call
  `finishAutofillContext` after typing on a device, which could offer to
  save what was typed.
- F03's doc still calls F04 "not built yet" and lists "a wrong hint" as
  not covered; F04 now covers it. F03's files are left to its owner.
