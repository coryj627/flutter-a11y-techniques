# F04 probe: autofill hints and groups on each platform

Run on 2026-12-18, Flutter 3.47.5, before the F04 tests were written. The
fixture is `probe.dart.txt` (a second entry point, not part of the app):
24 fields and a button, each field with the identifier `pNN` on a plain
`Semantics` round it and a label starting with its number.

| Field | Hints | Group |
| --- | --- | --- |
| p01 to p10 | `name`; `fullStreetAddress` (address keyboard); `addressCity`; `addressState`; `postalCode`; `countryName`; `streetAddressLine1`; `streetAddressLine2` and `postalAddressExtended`; `streetAddressLevel2`; `addressCity` and `streetAddressLevel2` | A |
| p11 to p20 | `givenName`; `familyName`; `name` on a "Family name" field; `telephoneNumber` (phone keyboard); `oneTimeCode` (number keyboard); `birthday`; `newUsername`; `null`; an empty list; `newPassword`, obscured | none |
| p21 to p23 | `email` (email keyboard); `newPassword`, obscured; `username` | B |
| p24 | `givenName` on a `CupertinoTextField` in `Semantics(label:)` | none |
| p25 | a button calling `TextInput.finishAutofillContext()` | |

Fields are Material `TextField`s unless the row says otherwise. Nothing
typed anywhere is a real value, and no credential was saved.

## How each platform was looked at

- **Widget level.** A throwaway widget test (`probe_widget_test.dart.txt`)
  that focuses each field and prints what it sends the platform when
  editing starts (`TextInput.setClient`). Output: `widget.txt`.
- **Web.** A throwaway Playwright spec and config (`probe_web.js.txt`,
  `probe_web.config.js.txt`) against a release build of the probe, in
  Chromium and WebKit: every `<input>`'s `type`, `inputmode`,
  `autocomplete`, `name`, `id`, and `form` before, focused, after typing,
  and after another field was clicked; the page's `<form>` elements and
  any input outside Flutter's semantics tree; Chromium's accessibility
  tree through CDP; and plain HTML controls (`<input autocomplete=...>`
  in a `<form>`) read the same way. Output: `web.txt`.
- **Android.** Pixel 10a emulator, Android 17, under the device lock. A
  throwaway instrumented test (`ProbeF04Test.kt.txt`, run with
  `-Ptarget=lib/probe.dart`) that clicks each field and logs the editor
  the input method serves and the autofill structure the FlutterView
  gives the autofill framework, read with a recording `ViewStructure`
  (the one F03's probe used), and `dumpsys autofill` at three points. A
  native `EditText` with `setAutofillHints(POSTAL_CODE)` is the control.
  The emulator's autofill service was left as found (Google's, set before
  this probe; `accounts=0`); nothing was configured. Output: `android.txt`
  (a summary, then the raw log) and `android_instrument.txt`. Two lines of
  an unrelated message landed in the middle of the raw log and cut one
  line of p01's first read (its seventh entry); p01's full group is in
  every later read.
- **iOS.** iPhone 17 simulator, iOS 27.2, under the device lock. No
  XCUITest query reads a text content type, so the probe app was built
  with a temporary hook in `ios/Runner/AppDelegate.swift`
  (`AppDelegate.swift.txt`, reverted, never committed) that every half
  second prints each view in the app's windows that conforms to
  `UITextInput`: its `textContentType`, secure flag, keyboard type,
  whether it is first responder, and its frame. The probe app, given
  `--dart-define=PROBE_CYCLE=true`, focuses each field in turn. Output:
  `ios.txt`. `content_types.swift.txt` printed the raw value of every
  `UITextContentType` constant the engine uses (built for Mac Catalyst,
  no simulator needed); output `content_types.txt`.

## What was seen

### Widget level

Every field sends its own hints, all of them. A field in a group also
sends the hints of every field of the group (`fields`); a field in none
sends `fields=null`. `null` sends `autofill=null`; an empty list sends an
autofill configuration with no hints. The button sends
`TextInput.finishAutofillContext` with `true`.

### Web

- Every field that is not obscured and has no email keyboard has
  `autocomplete="off"` before, while, after typing, and after leaving,
  whatever its hints (FL-161). While it is edited the first hint's token
  is written as `name` and `id`: `name`, `street-address`, `postal-code`,
  `country-name`, `address-line1`, `address-line2` (the first of p08's
  two), `address-level2`, `given-name`, `family-name`, `tel`,
  `one-time-code`, `bday`. A hint with no web value is written as it is:
  `addressCity`, `addressState`, `newUsername` (and only the first of
  p10's two). p18 and p19 get no `name`.
- The obscured fields (p20, p22): `type="password"`, `autocomplete="off"`
  before, `new-password` from the first focus on. p21: `inputmode="email"`
  and `autocomplete="email"` at all times.
- No field is in a form (`form` is null), the page has no `<form>`, and
  there is no input outside Flutter's semantics tree, for group A, group
  B, and the fields in none, before and while editing (FL-600).
- Ids repeat once both fields have been edited: `name` (p01, p13),
  `given-name` (p11, p24), `new-password` (p20, p22).
- Chromium's accessibility tree has no autocomplete property for any
  field, and none for a plain `<input autocomplete="email">` either: the
  DOM attribute is the only place the purpose is.
- Plain HTML: `input.autocomplete` reads back a valid token as written
  and an unknown one, such as `addressCity`, as "". The same in WebKit.

### Android

- Nothing focused: the structure is empty. A native `EditText` gives its
  hints at any time.
- Editing a field of group A: ten entries, one per field of the group,
  the edited one with its real bounds and the rest 1 by 1 pixel. Editing
  a field in no group: one entry. p18 (`null`): no entry at all. p19
  (empty list): one entry with no hints.
- The hints, translated by the engine: `personName`, `streetAddress`,
  `addressLocality`, `addressRegion`, `postalCode`, `addressCountry`,
  `personGivenName`, `personFamilyName`, `phoneNumber`, `smsOTPCode`,
  `birthDateFull`, `newPassword`, `emailAddress`, `username`. Not
  translated, passed as written: `streetAddressLine1`,
  `streetAddressLine2` (with `extendedAddress`, p08's second hint),
  `streetAddressLevel2`. Every hint of a field is given, not only the
  first.
- After the keyboard went away the structure was unchanged; after
  `finishAutofillContext` it was still group B's, the email being edited.
- `dumpsys autofill`'s session history, which the autofill framework
  keeps outside the app: one session for group A, started when p01 was
  edited, and none for p02 to p10; one for each field in no group that
  the history still held (it keeps ten: p13 to p17, p19, p20, p24); none
  for p18 (`null`), between p17's and p19's; one for group B, started at
  p21, none for p22 and p23, and one more when the probe went back to
  p21 to type in it. So the framework, not only the
  app, sees a group as one form and a field with autofill off as nothing.
  The service is not enabled for the app (`isEnabled=false`) and showed
  nothing.

### iOS

- While a field is edited, the view iOS edits for it (a 1 by 1 point
  `FlutterTextInputView`) has the first hint as its text content type:
  `name`, `street-address`, `address-level2` (`addressCity`),
  `address-level1` (`addressState`), `postal-code`, `country-name`,
  `address-line1`, `address-line2` (the first of p08's two),
  `given-name`, `family-name`, `tel`, `one-time-code`, `new-password`,
  `email`, `username`. Only the first hint counts: p10 (`addressCity`,
  `streetAddressLevel2`) is `address-level2`.
- A hint the engine does not translate is passed as it is, and is then no
  content type iOS defines (`content_types.txt` has every raw value):
  `streetAddressLevel2`, `birthday` (iOS's is `bday`), `newUsername`.
  `username` and `url` are passed as they are too, and happen to be iOS's
  own values.
- p18 (`null`): content type `""`. p19 (empty list): `nil`, iOS's
  default. Neither names a purpose.
- A group with no password field (group A) gives iOS one view, the field
  being edited. A group with a password (group B) gives a view for every
  field of the group, each with its content type, the edited one first
  responder, all `FlutterSecureTextInputView`s (the engine's autofill
  context for password forms); a new password alone (p20) gives one. Once
  p24 was edited, group B's three views stayed in the window with zero
  frames.
- The keyboard types matched the keyboards asked for (5 phone pad, 4
  number pad, 7 email). Nothing was typed on iOS.
- Round 2, on the catalog's own examples, read what iOS shows outside the
  app while each field of `good-new-account` and `bad-no-group` is edited
  (`ProbeF04UITests.swift.txt`, a throwaway XCUITest run under the device
  lock; its output trimmed in `ios_round2.txt`). With the new password in
  a group with the email, iOS shows "Use Strong Password?" with "Fill
  Strong Password" (`GenerateStrongPasswordButton`) and a Close button in
  place of the keyboard. With the new password alone, it shows the
  keyboard and only a "Passwords" button above it. Neither email gets
  either. Nothing in what iOS showed was tapped, and nothing was typed into
  a password, so nothing was offered for saving. The iOS suite asserts
  this (`F04AutofillInputPurposeUITests.testEveryFieldWhileEdited`).
