# Spec: F12 Stepper / spinbutton

Status: Draft 1 (2026-12-18), written with the build. Wave 6, remaining
forms. Flutter pin: 3.47.5.

A stepper, or spin button, sets a number by stepping it up and down: iOS's
`Stepper`, the ARIA `spinbutton`, HTML's `<input type="number">`.

**Flutter has no such widget, and none of the "good" examples here is a
spin button.** Each is the nearest thing the SDK's own widgets give, a
number field or a value between two step buttons, through their
documented parameters. Every one leaves R1, R2, R3 and R5 unmet (section
4): it is three stops, not one control; it reports no minimum or maximum;
it has no spin button role and no adjustable trait, so no screen reader
can step it; and no key steps it. The ones with a field leave R4 unmet
too: a step is not announced, and the new value is read only by moving to
the field. `good-cupertino` leaves R7 unmet as well (FL-001). The detail
per example is in section 5.

Material's `Stepper` widget is not this pattern: it is a multi-step
wizard (a sequence of steps with titles and content), and is out of
scope. Left to others:

| Left out | Owner |
| --- | --- |
| A value picked from a continuous or stepped range by dragging | [F10 Slider](F10-slider.md) |
| How a value and its state are worded | [S14 Values and state descriptions](S14-values-and-state-descriptions.md) |
| The number keyboard (`TextInputType.number`) | [F03 Keyboard types](F03-keyboard-types.md) |
| A field's label in general | [F01 Text fields and labels](F01-text-fields.md) |
| Announcements in general | [I12 Announcements and live regions](I12-announcements.md) |
| Material's `Stepper`, a multi-step wizard | Not built |

## 1. Rule

A control that sets a number by steps is one control, named by its
visible label, that reports its value, minimum and maximum; a screen
reader can step it (VoiceOver's swipe up and down, TalkBack's volume keys
or adjust actions) and hears the new value; Up and Down step it and Home
and End go to its limits; where it has a text field the value can be
typed; and a step past a limit is not offered.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: no stepper or spin button widget, and the spin button role is not implemented ([FL-630](../flutter-limitations.md#fl-630)); the nearest is three stops with no range, which no screen reader can step and whose keys do not step it ([FL-631](../flutter-limitations.md#fl-631)); TalkBack does not say a filled field's label ([FL-015](../flutter-limitations.md#fl-015)); at a limit keyboard focus goes to the control before the disabled button ([FL-633](../flutter-limitations.md#fl-633)) | Limitation: FL-630, FL-631, FL-633; VoiceOver's cursor can leave an `IconButton` disabled under it for the screen's Back: in `good-live-value` and `bad-silent-value` ([FL-634](../flutter-limitations.md#fl-634)) | Limitation: FL-630, FL-631 (a `textbox` and two buttons, no `aria-valuemin` or `aria-valuemax`); the field's value is not in the page until it is focused, and is stale after ([FL-632](../flutter-limitations.md#fl-632)); FL-633; Enter does not press a `CupertinoButton` ([FL-002](../flutter-limitations.md#fl-002)) |

There is no documented parameter that gives one control, a range, a role
or the keys, so no platform applies. No example adds a hand-built fill: a
hand-built adjustable node was measured in the probe (fixture n05) and is
a slider on Android and the web, not a spin button (FL-630), and a fill
would be a custom solution, which never makes a platform apply.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The control's name, its role, and its value with its limits must be programmatically determinable, and a change of value must reach assistive technology. Every example falls short (section 2); `bad-unnamed-buttons` fails the name of its buttons on every platform. |
| [4.1.3 Status Messages](https://www.w3.org/TR/WCAG22/#status-messages) | Where the value is a text beside the buttons, its change is a status that must be announced without moving focus: `good-live-value` meets it with a live region, `bad-silent-value` fails it. |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Every example can be stepped with Tab and Enter or Space (on the web Space for `good-cupertino`, FL-002); the pattern's own keys (R5) are not given (FL-631). |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | One control, named by its visible label | [iOS: Steppers](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Steppers.md) (the visible label is the accessibility label), [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) (one element with the role, labelled by its visible label) |
| R2 | Its value, minimum and maximum are reported | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) (`aria-valuenow`, `aria-valuemin`, `aria-valuemax`), [MDN: input type=number](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number) (`min`, `max`, `step`) |
| R3 | The spin button role, or the platform's adjustable control, so that a screen reader can step it | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/), [MDN: input type=number](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number) (its implicit role is `spinbutton`) |
| R4 | A changed value is announced, or can be read without moving | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) (focus stays on the spin button, whose value is its own) |
| R5 | Up and Down step the value; Home and End go to the minimum and maximum; Page Up and Page Down step further (optional) | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/), keyboard interaction |
| R6 | Where there is a text field, the value can be typed | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) (an editable spin button), [MDN: input type=number](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/number) |
| R7 | A step past a limit is not offered: at its limit a step button is disabled, and says so | [APG: Spinbutton](https://www.w3.org/WAI/ARIA/apg/patterns/spinbutton/) (the value stays within `aria-valuemin` and `aria-valuemax`) |

Flutter references for the mechanisms used:

- [`TextField`](https://api.flutter.dev/flutter/material/TextField-class.html), with `keyboardType: TextInputType.number` and [`FilteringTextInputFormatter.digitsOnly`](https://api.flutter.dev/flutter/services/FilteringTextInputFormatter/digitsOnly-constant.html)
- [`IconButton.tooltip`](https://api.flutter.dev/flutter/material/IconButton/tooltip.html), `onPressed: null` to disable
- [`CupertinoTextField`](https://api.flutter.dev/flutter/cupertino/CupertinoTextField-class.html), named with `Semantics(label:)` as in F01 (FL-016)
- [`SemanticsProperties.liveRegion`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html)

Radix comparison bar: Radix has no number field primitive; the native
`<input type="number" min max>`, which Chromium exposes as
`spinbutton` with its value and limits, and steps with Up and Down (the
probe's comparison bar).

## 5. Examples

Every example is a value from 1 to 5 that starts at 4, one step below its
maximum, so that one press of Increase reaches the limit.

### Good

None of these is a spin button (above). "Unmet" is what each leaves of
section 4.

| Slug | Variant | What it shows | Mechanism | Meets | Unmet |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Material | A number field labelled Quantity between Decrease and Increase, each disabled at its limit | `TextField` with `TextInputType.number`, `digitsOnly` and `labelText`; `IconButton`s with `tooltip` and `onPressed: null` at a limit | R6; R7 (disabled state on every platform); names on Android only in part (FL-015) | R1, R2, R3, R4, R5 |
| `good-cupertino` | Cupertino | The same with Cupertino widgets | `CupertinoTextField` named with `Semantics(label:)`, the visible label excluded (F01, FL-016); `CupertinoButton`s whose `Icon` has a `semanticLabel`, `onPressed: null` at a limit | R6 | R1, R2, R3, R4, R5, R7 (a disabled `CupertinoButton` says nothing, FL-001); on the web Enter does not press it (FL-002) |
| `good-live-value` | Material | "Tickets: N" between Decrease and Increase, the look of iOS's stepper, with no field | `Text` in `Semantics(liveRegion: true)` between `IconButton`s with `tooltip` | R4 (each step announced, TalkBack, VoiceOver on iOS and the web); R7 | R1, R2, R3, R5; R6 does not apply (no field) |

The hazard in all three: when Enter or Space on Increase reaches the
maximum, the button is disabled and Flutter moves keyboard focus to the
control focused before it (FL-633). In `good-live-value` that is
Decrease, so a keyboard user's next Enter steps the value back down; in
the two with a field it is the field, whose next Enter takes focus off
every control (FL-461). Leaving the buttons enabled at the limits, doing
nothing there, was measured (probe fixture n06): focus then stays, but
nothing reports the limit, since the button stays enabled in every tree
(R7 unmet instead). The examples keep the buttons disabled, Flutter's
documented way to say a button does nothing, and assert the hand-off at
every layer; which of the two to show is a decision for the owner.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unnamed-buttons` | `good-material` with no `tooltip` on the step buttons: each is read as "Button", and nothing says which way it steps | R1 | 4.1.2 |
| `bad-silent-value` | `good-live-value` without the live region: a step changes the number on the screen and a screen reader, left on the button, says nothing | R4 | 4.1.3, 4.1.2 |

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by what Space does there (iOS). A test that says a key does nothing shows
in the same launch that keys arrive.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark; 200% text at 320 by 640, both buttons stepping. Every example, as Android and as iOS: two buttons and a text field (value "4") or a text ("Tickets: 4"); no node on the screen with a minimum, a maximum, the increase or decrease action, the spin button role or the slider flag (FL-630, FL-631); `SemanticsRole.spinButton` throws "Missing checks" (FL-630). Names: the `IconButton`s' tooltips, the `CupertinoButton`s' icon labels, the field named Quantity once; `bad-unnamed-buttons`' buttons with no label, tooltip, value or hint, and failing `labeledTapTargetGuideline`. The tap action steps the value and the node that shows it; only `good-live-value` has a live region. At the maximum Increase is disabled (no tap action); `good-cupertino`'s reports no enabled state and keeps its tap action (FL-001). The keyboard: Tab goes Back, Decrease, (field,) Increase; Enter on Increase at the limit hands focus to the field or to Decrease, whose next Enter steps down (FL-633); in the field Up, Down, Home, End, Page Up and Page Down leave the value, and a digit typed sets it, which the step buttons then follow; "4a9" types 49, with no invalid state (FL-631); a value typed beyond a limit (49, 0) disables the step out past it and the step back goes to the limit, so no button moves the value against its name; Up and Down on Increase do not step |
| L3 web | Two buttons (by name; `bad-unnamed-buttons`' unnamed) and a `textbox` named Quantity of `type="text"` (FL-162) or the text; no `spinbutton`, `slider`, `aria-valuemin`, `aria-valuemax`, `input[type=number]` or `input[type=range]` in the page or Chromium's tree. The field's `<input>` is empty until it is focused and stale after, with Increase's `aria-disabled` as the control (FL-632). `aria-disabled="true"` at a limit; none on `good-cupertino`'s (FL-001). Tab order as L1; in the field and on Increase the arrow keys, Home, End, Page Up and Page Down do not step, Enter and typing do; Enter at the limit hands DOM focus to the field or to Decrease, whose next Enter steps down (FL-633); `good-cupertino`'s Enter does nothing and Space steps, with the same hand-off (FL-002). A value typed beyond a limit: the step out disabled and doing nothing, the step back to the limit. `good-live-value`'s value is written to Flutter's polite live region element when the screen opens (FL-010) and after each step, each emptied about 300 ms later (FL-012's timer); in the others a step writes nothing, the value seen to change in the same launch. The web VoiceOver judges, on made-up phrases |
| L3 Android | Classes and names (`Button`, `EditText` with the label as its hint only, FL-015); no `RangeInfo`, no `SeekBar`, no adjust action; at the maximum Increase not enabled, `good-cupertino`'s enabled and clickable (FL-001); the value text's live region; Tab order, the hand-off at the limit (FL-633), and the field's keys and typing, by `isFocused`, as L1; a value typed beyond a limit, as L1 |
| L3 iOS | Buttons, a text field named Quantity with value 4, or the text; no stepper, slider, increment or decrement arrow, picker or wheel; at the maximum Increase not enabled, `good-cupertino`'s enabled (FL-001); Space steps, and at the limit hands focus on (FL-633): in the examples without a field the next Space steps down, in the others a digit typed then is the field's; in the field the arrow keys, Home, End, Page Up and Page Down leave the value, and typing sets it, a digit sent by `typeKey` as the keys are proving they arrive; a value typed beyond a limit, as L1. Return is not used: in the probe it pressed nothing in the simulator |
| L4 TalkBack | Whole utterances (`== A / B`), judged whole (`STRICT`): Decrease and Increase ("Decrease quantity. Button"; a `CupertinoButton`'s "Decrease quantity / Button"; `bad-unnamed-buttons`' "Button"); the field "4 / Edit box / …" with no name (FL-015), or "Tickets: 4"; the click action on Increase to the maximum: "Tickets: 5" in `good-live-value`, silence in the others, each silent row followed by its liveness control; the field or the value again at 5. The Android test checks that TalkBack's focus stayed on Increase |
| L4 VoiceOver iOS | Decrease, the field or the value, Increase; after a double tap on Increase to the maximum, all that VoiceOver says by itself: `good-live-value`'s "Tickets: 5", and nothing of the value in the others (R4), with "Back Button" last let pass, the cursor leaving the disabled button for Back (FL-634: heard in `good-live-value` and `bad-silent-value`, not in the three examples with a field); the field or the value again, with 5, which also shows the capture was live |
| L4 VoiceOver web | Judged in `web_tests/vo/f12_vo_walks.js`, each phrase alone and whole, VoiceOver's hints left out, a capture mixed with a notification refused: Decrease and Increase given DOM focus, read as buttons (`bad-unnamed-buttons`' with no name), Decrease with " group" after it where VoiceOver names the unnamed group its cursor enters; VoiceOver's own activation of Increase to the maximum: the value 5 (a field's read afterwards by focusing it, FL-632), DOM focus moved to Decrease, the control focused before Increase in this walk, the field examples included (FL-633), and Decrease read there, as a button or by the tooltip Flutter announces as an `IconButton` gets focus, which is also the proof that the capture was live; `good-live-value`'s "Tickets: 5" heard, the others' value not |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/f12](../evidence/probes/f12/README.md), with the raw
output of each platform, a table per requirement, the SDK source read,
and the control checks.

- **No widget, no role** (FL-630). `SemanticsRole.spinButton` throws in a
  debug build; a hand-built adjustable node is a slider on Android and
  the web.
- **The nearest composition** (FL-631) has no range, no role, and no
  keys that step it. Typing works, unchecked.
- **The web field's value** is not in the page until it is focused, and
  stale after (FL-632).
- **Focus at a limit** (FL-633): disabling the focused button hands focus
  back to the control before it, with `IconButton`, `TextButton` and
  `CupertinoButton` alike; a plain HTML button drops focus to the page
  instead. VoiceOver on iOS can leave an `IconButton` disabled under its
  cursor for the screen's Back (FL-634): in the probe a bare one did, with
  and without a live region; in the examples, the two with a value text
  did and the three with a field did not; a `TextButton` and a
  `CupertinoButton` kept the cursor.
- **A live region announces each step** on every platform, and on the
  web is written when the screen opens too (FL-010).

**Not done yet.** Android before 17; a real hardware keyboard on Android
and iOS; Switch Access and Switch Control; VoiceOver in WebKit;
right-to-left; a native `UIStepper` as the iOS comparison bar.
