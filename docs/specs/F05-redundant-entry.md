# Spec: F05 Redundant entry

Status: Draft 1 (2026-12-19), written with the build. Wave 6. Flutter
pin: 3.47.5.

What the user has entered in a process, and a later step of that process
needs again, is filled in there or offered to pick, so the user does not
have to remember it and type it again. This is WCAG 3.3.7. In Flutter it
is app behaviour built from ordinary widgets: a field's `initialValue` or
its `TextEditingController` carries the value, a pushed route is given it,
and a `CheckboxListTile` or a `CupertinoSwitch` copies it on request.

A field's label is [F01](F01-text-fields.md), its instructions
[F02](F02-input-instructions.md), its keyboard [F03](F03-keyboard-types.md),
and its autofill hint and input purpose (WCAG 1.3.5) F04 Autofill and
input purpose. Browser or platform autofill does not meet 3.3.7
(Understanding 3.3.7), so it is not used for it here; the address fields
carry the hints F04 gives them only because they are part of the flow.
Where focus goes when a step opens is [I03](I03-focus-management.md) and
[S06](S06-screen-titles.md); the iOS reference pairs it with this
technique, but it is not 3.3.7, and the steps here are pushed routes,
whose focus the framework handles (section 7). The box is
[F07](F07-checkbox.md)'s and the switch [F09](F09-switch.md)'s; their
own gaps are theirs.

## 1. Rule

Information the user entered earlier in the same process, which a later
step asks for again, is filled into that step's field, or the step offers
a control that fills it. The field holds it as its own value: read with
the field's name, and editable.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Applies | Limitation |

- **Android.** The value carried forward is the field's own text, but
  TalkBack reads a field that has text without its label
  ([FL-015](../flutter-limitations.md#fl-015)): the user hears the order
  number, or the street address the box copied, and not which field it is
  in (R3). No workaround in the SDK.
- **iOS.** The value is the field's value, and VoiceOver reads it after
  the field's label: "Order number ORD-0042 Text field".
- **Web.** A value the app filled in is not in the page until the field
  is focused (FL-632, recorded in F12): its `<input>`
  is empty, and so is the browser's accessibility tree, so a screen reader
  that reads the page without moving focus finds the field empty (R3).
  Focus, from Tab or VoiceOver's cursor, writes the value, but too late
  for VoiceOver in Chromium: as its cursor first lands on the copied
  billing street address it says "Billing street address edit text", and
  on the carried order number "Order number edit text", the bad example's
  words; only on a second visit does it read the value. In WebKit it reads
  the value at once. No workaround in the SDK.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [3.3.7 Redundant Entry](https://www.w3.org/TR/WCAG22/#redundant-entry) | "Information previously entered by or provided to the user that is required to be entered again in the same process is either: auto-populated, or available for the user to select." |

3.3.7 has three exceptions, and the examples stay outside each of them:

- **Re-entering is essential.** Nothing here tests memory, and nothing is
  asked twice to confirm it (no "type your email again"). The second step
  asks for the order number to confirm which order is returned, and
  showing it filled in serves that as well as typing it.
- **Required for security.** No field is a password, a code, or anything
  else secret: no field is obscured, which the widget tests check. A
  password is never filled in from an earlier step here.
- **No longer valid.** The values are carried within one visit to the
  example, seconds after they were typed, and nothing expires.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | What the user entered in an earlier step, which a later step needs, is filled in there: the app keeps it between steps | [iOS Redundant Entry](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/RedundantEntry.md) ("Save user-entered data between steps"; its good example carries the invoice and plate numbers into the payment step), [Understanding 3.3.7](https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html) (an identifier pre-filled, and editable, in a confirmation step), [G221](https://www.w3.org/WAI/WCAG22/Techniques/general/G221) (its test: was the information asked for in an earlier step, and is it pre-filled or shown?) |
| R2 | Or the step offers it to select: a control that fills it on request, such as a "billing address same as shipping address" checkbox | Understanding 3.3.7 ("available to select", a checkbox that copies one address to the other), G221 (its first example), [Android View Autofill Input Fields](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutofillInputFields.md) and [Android Compose Autofill Controls](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/AutofillControls.md) ("Supply known application data": a shipping address filled from the billing address already entered) |
| R3 | What is filled in is the field's own value, which assistive technology reads with the field's name, and the user can edit it | Understanding 3.3.7 (the pre-filled identifier "can be edited"), iOS Redundant Entry (VoiceOver reads the carried fields), [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) for the name and the value |

Not a requirement here: moving focus between steps, which the iOS
reference does along with carrying the values (owned by I03 and S06; its
bad example lacks both, which is two defects). An announcement when the
box copies: neither 3.3.7 nor any source asks for one, and the box shows
its new state while the copied values are in the fields themselves.

Flutter references for the mechanisms used:

- [`TextFormField.initialValue`](https://api.flutter.dev/flutter/material/TextFormField/TextFormField.html) and [`TextEditingController`](https://api.flutter.dev/flutter/widgets/TextEditingController-class.html)
- [`Navigator.push`](https://api.flutter.dev/flutter/widgets/Navigator/push.html) with a [`MaterialPageRoute`](https://api.flutter.dev/flutter/material/MaterialPageRoute-class.html)
- [`CheckboxListTile`](https://api.flutter.dev/flutter/material/CheckboxListTile-class.html)
- [`CupertinoSwitch`](https://api.flutter.dev/flutter/cupertino/CupertinoSwitch-class.html) in a [`CupertinoListTile`](https://api.flutter.dev/flutter/cupertino/CupertinoListTile-class.html), and [`CupertinoTextField`](https://api.flutter.dev/flutter/cupertino/CupertinoTextField-class.html)

Comparison bar: an HTML `<input>` whose `value` the page sets, which the
browser's accessibility tree exposes as the field's value whether or not
it is focused (the probe's plain HTML control).

## 5. Examples

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-same-as-shipping` | Material | A shipping and a billing address; ticking "Billing address same as shipping address" copies the shipping fields into the billing fields, which stay editable; unticking leaves them | `CheckboxListTile` whose `onChanged` sets the billing controllers' text | R2, R3 |
| `good-steps` | Material | An order number on step one; Next opens step two, whose order number starts with it, editable, beside a new field | `Navigator.push` of a `MaterialPageRoute`, the field's `initialValue` | R1, R3 |
| `good-cupertino` | Cupertino | `good-same-as-shipping` with Cupertino widgets: form sections, borderless text fields, and a switch row | `CupertinoSwitch` in a merged `CupertinoListTile` with `onTap`; `CupertinoTextField` with `Semantics(label:)` (FL-016) | R2, R3 |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-asks-again` | The second step asks for the order number entered in the first step with an empty field and nothing to pick it from, so the user has to remember it and type it again | R1, R2 | 3.3.7 |

`bad-asks-again` is `good-steps` with one change: the second step is not
given the number. Its first step, its route, its title and its other
field are the same, so the empty field is its only defect.

There is no widgets-layer example: the mechanism is the same controller
or `initialValue` under any field. A "select from earlier values" list
(`DropdownButtonFormField`) was not built: the box is the source's own
example of "available to select", and a dropdown would bring in the
select's own gaps (F13). Only one bad example was built: the box's
missing counterpart, a billing address with no box, is the same defect
as `bad-asks-again` on a single screen.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines, light and dark, before and after the copy or on the second step; no overflow at 200% text at 320 by 640, the second step too. Each field is a named, unobscured text field. Ticking copies the typed shipping address: the billing fields' semantics value, controller text and drawn text agree, and the copy is not counted as typing; the copy can be edited and unticking leaves it. Tab reaches the fields and the box in order, and Space on the box copies. On `good-steps` the second step's order number is the first step's, as its semantics value, editable, and sent; Back keeps the first step's number; Enter on Next opens the step, Tab goes to its Back button then the field, and Back puts focus on Next. `bad-asks-again`: the second step's field is empty and no node on the step holds the number, with `good-steps` through the same steps as its control. |
| L3 web | Names and roles; the box is a checkbox and the switch a switch, `aria-checked` before and after a click and after Space. The copied billing values and the carried order number are empty in the `<input>` and in Chromium's accessibility tree before focus (FL-632 (recorded in F12), written to fail when fixed), and the values once Tab focuses each field; the bad example's field is empty then too. Enter on Next puts focus on the route's Back button; Back returns it to Next with the number kept. |
| L3 Android | Each field is an `EditText` with its label in its hint text and no text; the box and the switch are checkable. After typing and a click on the box, the billing fields' text is the shipping address and the count did not move; unticking leaves it. The second step's order number has the first step's text on `good-steps` and none on `bad-asks-again`, and no node there holds it; a correction is accepted and sent. |
| L3 iOS | Each field is a text field with its label and no value; the box and the switch are switches (FL-035). Typed values are read back first (key delivery). A tap on the box sets its value to 1 and the billing fields' values to the shipping address; untapping leaves them. The second step's order number has the first step's number on `good-steps` and none on `bad-asks-again`, and no element there holds it. |
| L4 TalkBack | On each address example, the box before and after its click, the copied billing street address, and the count; on each step example, the second step's order number. Whole utterances (STRICT). |
| L4 VoiceOver iOS | After the setup, done with VoiceOver off: each address example from its heading to its count, and each second step from its title to its count, whole utterances, with or without VoiceOver's hint. |
| L4 VoiceOver web | Rows (section 6.1): the activation of the box or the switch and the move onto the copied billing street address; the activation of Next, the move to the second step's title and onto its order number; then on every example one move back (`back`) and one forward onto the same field again (`again`). Each row's speech, per browser, and its page readings. |

### 6.1 Web VoiceOver rows: required and allowed

Each row's speech is compared whole with the lists in
`EXPECTED` (`web_tests/vo/f05_vo_walks.js`), after VoiceOver's hints are
taken out. A row is right only when its speech is one of those lists and
every reading after it (whether the box is checked, the value the page
has for the row's field, what has DOM focus, the count) is what `STATE`
gives. Nothing allowed stands in for required speech: a row with only
hints, or nothing, is wrong.

Required speech differs by browser where the recordings of 2026-12-19
heard it differ; each browser's list is accepted only in that browser.
On a move onto a text field VoiceOver replaces its reading with its help
before its last phrase can be read. Guidepup, started with
@guidepup/playwright's "initial" capture, reads VoiceOver's last phrase
once, 50 ms after each action, and logs it: the entry is one of
VoiceOver's phrases, never several joined, or empty (a committed test runs
Guidepup's own client to show it: `GuidepupLogsOneRead` in
`tool/test_voiceover_web_f05.py`). After every action the entry is read at
once and judged as the row's first phrases, marked `[logged]` in the
record; a wrong one is held before the polling starts. It is left out only
when it is exactly the whole phrase from before the action (VoiceOver had
not spoken yet at Guidepup's read); an entry that only starts with that
phrase is one utterance and is judged whole, never cut (Codex, F05 round
4). It is split at ". " only to take VoiceOver's help apart from page
speech: help is taken out sentence by sentence and every piece of page
speech is judged. An entry with a notification in it is kept whole, so the
notification rules come first. Polling then starts from what the log
ended on: only its first read may match it and not count, and only when
it is the whole entry, or the help the entry ended on read whole (help
sentences joined again, nothing else); a piece of page speech alone, or
page pieces joined other than as the whole entry, are new speech (Codex,
F05 rounds 3 and 4). Every change after that is new speech, a return to
the phrase from before the action included. A phrase VoiceOver says twice
in a row, identically, cannot be told from no change by any reader of its
last phrase; such a repeat is not counted. The row's phrases are the
logged ones then the polled ones, never recomputed, and a wrong verdict,
once held, is never replaced (Codex, F05 round 2).

| Example | Row | Required (whole), Chromium | Required (whole), WebKit | Allowed besides |
| --- | --- | --- | --- | --- |
| `good-same-as-shipping` | `ticked` | "checked" | "checked Billing address same as shipping address checkbox" | Hints with a Control-Option command |
| `good-cupertino` | `ticked` | "on" | "on Billing address same as shipping address switch" | Hints with a Control-Option command |
| `good-same-as-shipping`, `good-cupertino` | `billing` | "Billing street address edit text" (FL-632: the value is not read) | "12 Test Lane contents selected Billing street address edit text" | Hints with a Control-Option command; "To enter text in this field, type." |
| `good-same-as-shipping` | `back` | "Billing address same as shipping address checked checkbox" | the same | Hints with a Control-Option command |
| `good-cupertino` | `back` | "Billing address same as shipping address on switch" | the same | Hints with a Control-Option command |
| `good-same-as-shipping`, `good-cupertino` | `again` | "12 Test Lane contents selected Billing street address edit text" | the same | Hints with a Control-Option command; "To enter text in this field, type." |
| `good-steps` | `opened` | "Back button"; or "group", "Back button"; or "empty group", "Back Back", "Back" (heard in Guidepup's log as the step opened: `docs/evidence/probes/f05/voiceover-web-opening.md`) | "Back button" | Hints with a Control-Option command |
| `bad-asks-again` | `opened` | "Back button"; or "group", "Back button" | "Back button" | Hints with a Control-Option command |
| `good-steps`, `bad-asks-again` | `title`, `back` | "heading level 1 Step 2 of 2: Confirm your return" | the same | Hints with a Control-Option command |
| `good-steps` | `order` | "Order number edit text" (FL-632: the value is not read) | "ORD-0042 contents selected Order number edit text" | Hints with a Control-Option command; "To enter text in this field, type." |
| `good-steps` | `again` | "ORD-0042 contents selected Order number edit text" | the same | as `order` |
| `bad-asks-again` | `order`, `again` | "Order number edit text" | the same | as `order` |

On `order` in Chromium the good and the bad example say the same words;
the value reading (`ORD-0042` against empty) and `again` tell them apart.

A macOS notification alone is left out; read together with page speech it
makes the row incomplete, to record again. A phrase new after a row's
readings, before the next row's action, is the row's, marked late: only a
hint is allowed there.

## 7. What the build found (Flutter 3.47.5)

- **Carrying values is plain app code.** A controller set from another
  controller, or a pushed route's field given `initialValue`, is all it
  takes; no custom widget was needed (`docs/custom-solutions.md`).
- **Android: the label is lost** (FL-015). TalkBack reads the copied
  billing street address as "12 Test Lane, Edit box" and the carried
  order number as "ORD-0042, Edit box", without the field's name; the bad
  example's empty field is read by its label.
- **iOS: as required.** VoiceOver reads each filled field with its label
  and value ("Order number ORD-0042 Text field"), and the box as a switch
  (FL-035).
- **Web: the value is not in the page until focus** (FL-632, recorded in F12). The
  `<input>` and Chromium's accessibility tree read empty; focus writes the
  value at once in Chromium and about 50 ms later in WebKit. VoiceOver in
  Chromium still reads the field empty as its cursor first lands, and in
  WebKit reads the value; both read it on a second visit. Inherited:
  F04's FL-600 (an `AutofillGroup` gives the page no `<form>`, recorded in
  F04) means a browser cannot offer earlier entries either.
- **The live region on the count of requests sent was removed.** VoiceOver
  in Chromium read it, in place of the Back button that has focus, as the
  second step opened (first recording); the count line is plain text.
- **VoiceOver's reading of a text field is lost to its help** on a move,
  before a 50 ms read of its last phrase can see it. The web walk reads
  Guidepup's log of every action at once after it and judges it first
  (Codex, F05 round 1).

**Not done yet.** A list to select an earlier value
(`DropdownButtonFormField`); a review step listing every value; values
kept across launches; the 3.3.7 exceptions as examples.
