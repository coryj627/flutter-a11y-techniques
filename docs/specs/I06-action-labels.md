# Spec: I06 Action labels

Status: Draft 1 (2027-01-02), written with the build. Passed: widget tests,
the web tree (Chromium), the Android tree and TalkBack. **Not run: every iOS
test, which has not been compiled either, and VoiceOver on iOS and on the
web.** What this spec says of iOS is from Flutter's source and documentation.
Flutter pin: 3.47.5.

What a double tap, or a double tap and hold, will do, said by the screen
reader: "Double-tap to show order details" and not "Double-tap to activate".
Neighbours, none of them rebuilt here: a hint, which is read with the name
([S15](S15-hints.md)); a control's state
([S14](S14-values-and-state-descriptions.md)); what a link says
([C03](C03-stand-alone-link.md)); expand and collapse
([C05](C05-accordion.md), [C06](C06-disclosure.md)); more actions than these
two (I05).

## 1. Rule

Where a control's name does not say what using it does, its tap action has a
label that does, and so has its long press. The label is only what comes
after "Double-tap to", is on the control itself, and is true for the state
the control is in.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Limitation ([FL-911](../flutter-limitations.md#fl-911)) | Limitation ([FL-911](../flutter-limitations.md#fl-911)) |

iOS has no label for an element's activation and ARIA has none for an action,
and Flutter ignores both properties there, so R1, R3, R5 and R6's label cannot
be met. The iOS status rests on Flutter's documentation and source, and on
S15's probe of a button with an `onTapHint` alone; I06's own iOS tests have
not been run.

On Android two limitations are in the way and have a documented way round:
a label that changes alone is not sent
([FL-280](../flutter-limitations.md#fl-280)), and no widget has a parameter
for it ([FL-910](../flutter-limitations.md#fl-910)).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The inventory names it. It asks for the name, the role and the state of a control, and a label of an action is none of these: it must leave them as they are. So no bad example here fails it. |

No success criterion asks for an action label. The requirements below are
the sources', and the bad examples' "Fails" column is empty for that reason,
as in S15.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | A control whose name does not say what a tap does has a label on its tap action | [Android View: Accessibility Action Labels](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/AccessibilityActionLabels.md); [Android Compose: Custom Click Labels](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/CustomClickLabels.md); [Android: API defaults](https://developer.android.com/develop/ui/compose/accessibility/api-defaults) |
| R2 | The label is on the action of the control itself, and that action does what the label says | Custom Click Labels (a label given in semantics goes with the same action as the click) |
| R3 | The label is only what happens, worded to follow "Double-tap to": no gesture, no sentence of its own | Accessibility Action Labels (TalkBack says the first part itself); [SemanticsHintOverrides.onTapHint](https://api.flutter.dev/flutter/semantics/SemanticsHintOverrides/onTapHint.html) and [onLongPressHint](https://api.flutter.dev/flutter/semantics/SemanticsHintOverrides/onLongPressHint.html) (what happens, not how) |
| R4 | The label is not part of the name, which stays the control's own | [Google: content labels](https://support.google.com/accessibility/android/answer/7158690) (no instructions for use in a name); 4.1.2 |
| R5 | The label is true in the state the control is in | Derived from R2, no source says it in words: after a change of state the same action does something else. [Android: principles](https://developer.android.com/guide/topics/ui/accessibility/principles) asks for a label above all where a tap changes a state |
| R6 | A long press has a label too, and is not the only way to do what it does | Custom Click Labels and API defaults (the long click label); [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) for the other way |

Both CVS sources call TalkBack's own words, "activate", adequate for many
controls. A control with no label is therefore not a bad example here; a long
press with none is (`bad-long-press-unlabelled`), since nothing else on the
control says what it does.

### How a label is given in Flutter

| Widget | `Semantics(onTapHint:)` round it | Probe |
| --- | --- | --- |
| `FilledButton` and the other Material buttons, `SwitchListTile`, `Card` | Lost, unless a `MergeSemantics` joins them ([FL-040](../flutter-limitations.md#fl-040)) | p01, p02, p23, p28 |
| `IconButton` | In Material 3 as above; with `useMaterial3: false` it reaches it | p09, widget tests |
| `ListTile`, `InkWell`, `CupertinoButton`, `CupertinoListTile` | Reaches it, merged or not | p03 to p08 |
| `ExpansionTile` | The tile's own words stay | p21 |
| `ExpandIcon` | Merged, the words round it win. Alone, its own words are lost in Material 3 and kept with `useMaterial3: false` | p22, p26, widget tests |

The merge is for one control. A tile with a button in it must not be merged:
it becomes one node, and only the first tap can be reached (widget tests).

None has a parameter for it (FL-910).

## 5. Examples

Every example says what its last action did ("Last action: order details
shown") and counts the actions ("Actions: 1"), in plain text, so that a test
can compare what was done with what the label says.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-button` | Material | A button named by its order, "Order 1042": a double tap shows the order's details | `Semantics(onTapHint:)` round a `FilledButton`, merged by `TestId` | R1 to R4 |
| `good-long-press` | Material | A message that a tap opens and a long press pins or unpins; a button does the same as the long press | `Semantics(onTapHint:, onLongPressHint:)` round a `ListTile`; "Pinned" in its text | R1 to R6 |
| `good-state` | Material | A row whose tap resumes or pauses downloads; the label changes with the state | `Semantics(onTapHint:)` round a `ListTile` with the state in its subtitle | R1 to R5 |
| `good-cupertino` | Cupertino | The same as `good-button` on a `CupertinoButton.tinted`, "Visa ending 4242" | `Semantics(onTapHint:)` round it | R1 to R4 |

None is a custom solution: Flutter's own property is used as documented, and
only words are added (`docs/custom-solutions.md`). On the web Enter does not
press the `CupertinoButton`
([FL-002](../flutter-limitations.md#fl-002)); Space does. C01's `Actions`
round it is not repeated.

### Bad

| Slug | Defect | Cause | Violates | Fails |
| --- | --- | --- | --- | --- |
| `bad-label-lost` | TalkBack says "Double-tap to activate" though the code gives a label | `good-button` without the merge ([FL-040](../flutter-limitations.md#fl-040)) | R2 (and so R1) | — |
| `bad-gesture-in-label` | "Double-tap to double-tap to show order details" | `good-button`, the gesture in the label | R3 | — |
| `bad-sentence-label` | "Double-tap to Shows the order details." | `good-button`, the label a sentence, as a hint is | R3 | — |
| `bad-stale-label` | With downloads running: "Double-tap to resume downloads", and the double tap pauses them | `good-state` with the state in a text of its own above the row, so that only the label changes ([FL-280](../flutter-limitations.md#fl-280)) | R5 | — |
| `bad-long-press-unlabelled` | "Double-tap and hold to long press" | `good-long-press` without `onLongPressHint` | R6 | — |

Each is a good example with one thing changed, and has one defect, on
Android. On iOS and the web no label exists, so none of the five can be told
there from its good example by a label; the defect texts say so.

`bad-stale-label`'s state is still on the screen and in the tree, one stop
before the row, so that the state is not missing too.

**No widgets-layer example.** An `InkWell` takes the labels, and has no button
role (probe p05), so it would need a role and be a control built by hand,
which I01 and S13 show. Not repeated here either: a missing name (S01), a
missing state (S14), a hint with the gesture in it (S15 `bad-gesture`).

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The example list, and that none is a custom solution; the guidelines in light and dark and at 200% text on a 320 by 640 screen for the good examples. Each control: a button, its name, no hint, its exact labels, and no label on any other node. What is **sent to the engine** is read as well, by a recorder in place of the semantics update builder, since the framework's own node has the new label also where Android never gets it. Each action by semantics and by touch, and what it did; the button that pins; Tab, Enter and Space on the good ones. The label sent with each change of state, tap and long press. `bad-stale-label`: the new state is sent, the framework's node has the new label and nothing is sent for the row, until keyboard focus comes to it. `bad-label-lost`: the button has no label, and a node with no action has it. Beyond the examples: `IconButton` and `ExpandIcon` in Material 3 and 2, a tile with a button in it with the merge and without, and `ExpansionPanelList` |
| L3 web | Chromium. Each control a button with its name and no description, and no label of any example in any text or attribute of the page, before and after a click (FL-911). Tab, Space and Enter on the good ones; Enter does nothing on `good-cupertino` (FL-002); a long press with the mouse pins. The defects are not visible here |
| L3 Android | Each control a `Button` with its name and the exact labels of `ACTION_CLICK` and `ACTION_LONG_CLICK`, and no label on another node; each action performed, and what it did; a long press by touch; both changing labels, there and back. `bad-stale-label`: three changes of state by the action and three by touch, the label read three seconds after each: "resume downloads" every time. Tab, Space and Enter on the good ones |
| L3 iOS | **Not compiled, not run.** Each control a button with its name, no label in the tree, a tap, a long press, Tab and Space |
| L4 TalkBack | Whole utterances ("=="): each control; where a label changes, what the action did or the new state, and the control again; the count |
| L4 VoiceOver iOS | **Not compiled, not run.** The whole walk from the heading to the count: names and roles, nothing of a label |
| L4 VoiceOver web | **Not recorded.** Chromium. The first button given DOM focus, then VO-Right to the count; every phrase must be one of the listed ones (`EXPECTED` in `web_tests/vo/i06_vo_walks.js`), which were worked out and not heard. Tests of the walk with stand-ins: `tool/test_voiceover_web_i06.py` |

## 7. What the build found (Flutter 3.47.5)

Probe: `docs/evidence/probes/i06/` (README there). Transcript:
`docs/evidence/I06/talkback-android.md`.

### Requirement by platform

On the good examples. iOS is not in the table: nothing was measured there.

| Req | Android | Web (Chromium, tree only) |
| --- | --- | --- |
| R1 a label on the tap | `everyControlIsAButtonWithItsNameAndItsLabels`; TalkBack "Double-tap to show order details" | **Not met**: no label in the page (FL-911) |
| R2 on the control, and true of the action | the same test (no other node has a label); `eachActionDoesWhatItsLabelSays` | **Not met**, as R1; the action works |
| R3 wording | TalkBack's whole sentence (`talkBackWalk`) | **Not met**, as R1 |
| R4 not in the name | the same test: name, tooltip and hint | the name alone, no description |
| R5 true in each state | `goodState_theClickLabelFollowsTheState`, `goodLongPress_theLongClickLabelFollowsTheState`; TalkBack "pause downloads", "unpin message" | **Not met**, as R1 |
| R6 the long press | label "pin message"; TalkBack "Double-tap and hold to pin message"; the button (`theKeyboardReachesEachGoodControlAndActs`) | its label **not met**, as R1; the button pins, by Enter too |

### Findings

- **Why a label goes stale** ([FL-280](../flutter-limitations.md#fl-280), cause
  not known since C06): `SemanticsNode` decides whether to send a node
  without looking at its labels, so one that changes alone stays in the
  framework. It is not the merge. It happens to a `ListTile` with no merge
  and to a merged `FilledButton` alike, for the tap and the long press, and
  not when the control's text or state changes with it.
- **A label that is taken away stays**
  ([FL-912](../flutter-limitations.md#fl-912), new): there the node is sent,
  and the Android engine keeps the old label.
- **Whether a label reaches its control depends on the widget** (section 4).
  `TestId`, a `MergeSemantics`, hides this in every example but
  `bad-label-lost`, so the doc's first code block shows the merge.
- TalkBack says both labels in one utterance, after the name and the role:
  "Double-tap to open message. Double-tap and hold to pin message". It puts
  its own words in front as they are, so a label's capital, full stop or
  gesture is heard as written.
- A label on a control without that action adds no action (probe p15 to
  p17). It is harmless, and not an example.
- `ExpandIcon` in no merge loses the framework's own "Expand" in Material 3
  (p26, FL-040).
- Dropped: a label given to the default, "activate", as a bad example, since
  the sources call the default adequate.
- Limitation statuses, proposed and for the owner to confirm: the web (R1,
  measured in Chromium) and iOS (R1, from the source and the documentation).

**Not done yet.** iOS in every layer, and VoiceOver on the web. Android below
17. Switch Access, which the Compose reference says shows the label.
