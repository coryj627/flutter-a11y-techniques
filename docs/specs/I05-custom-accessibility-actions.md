# Spec: I05 Custom accessibility actions

Status: Draft 1 (2027-01-02), written with the build. Wave 9. Flutter pin:
3.47.5. **The iOS test class has not been compiled or run, and VoiceOver has
been recorded on neither iOS nor the web** (section 7).

A row that is swiped, or that has small buttons of its own, also offers what
it does by name to a screen reader, on the row itself: TalkBack lists the
names in its Actions menu, VoiceOver in its actions rotor.

| Left out | Owner |
| --- | --- |
| Moving an item by dragging, and the actions a reorderable list adds by itself | [I13 Drag and drop alternatives](I13-drag-and-drop-alternatives.md) |
| A value changed in steps, by the adjustable gestures | [I07 Adjustable](I07-adjustable.md) |
| Where focus goes when a row is removed, by a swipe or a button | [I03 Focus management](I03-focus-management.md). The good examples here change a row and never remove it |
| A merged or replaced row whose own controls are lost | [S10 Content group replacement](S10-content-group-replacement.md) |
| What a plain tap does, and its name (`onTapHint`) | I06 Action labels |

## 1. Rule

Everything a swipe or another gesture does on a row can also be done with a
visible, named control, by a tap and from the keyboard. On top of that the
row offers the same functions as named actions, on the one stop that has the
row's name. The actions are never the only way.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies (resting on earlier probes; I05's own iOS tests have not run) | Limitation |

- **Android.** Every requirement counted is met. TalkBack reads each trail and then
  "Actions available", and performing an action leaves its focus on the row.
  `Dismissible` by itself meets none of R1 to R4
  ([FL-920](../flutter-limitations.md#fl-920)): what it lacks is added with
  buttons and a documented parameter, so that is no reason for a limitation
  status. R6 is not met by these examples on purpose (section 4).
- **iOS.** The status rests on what was measured before I05:
  VoiceOver read "Message from Ana, Actions available" for a row with two
  custom actions in the batch 0 probe
  ([FL-022](../flutter-limitations.md#fl-022)), the same for a replaced group
  in S10's, and for a trail in a reorderable list in
  [I13's recording](../evidence/I13/voiceover-ios.md). The engine makes each
  one a `UIAccessibilityCustomAction` with its label (source read). Not
  verified on iOS: everything I05 itself adds, above all what VoiceOver says
  of the swipe's scroll actions and of the row in `bad-unnamed-stop`; and, as
  no test service can open the actions rotor, the names as VoiceOver gives
  them and that it performs them.
- **Web.** Named actions do not reach the page
  ([FL-022](../flutter-limitations.md#fl-022)): no element, attribute or text
  holds them, in Chromium or WebKit. So R3 is not met, and there is no
  workaround: ARIA's own `aria-actions` is a draft, and Flutter does not write
  it. What an action does is done by the visible buttons, which work with a
  click, a tap and the keyboard, so R1 and R2 are met and nobody is shut out.
  `good-cupertino`'s buttons are pressed by Space and not by Enter
  ([FL-002](../flutter-limitations.md#fl-002)).

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example: on the web the two examples called good meet every requirement but
R3 and, with it, R5.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | What a swipe does has to work from a keyboard. A screen reader's action is not a key |
| [2.5.1 Pointer Gestures](https://www.w3.org/TR/WCAG22/#pointer-gestures) | A swipe whose direction counts is a path-based gesture: a single pointer without one has to do the same |
| [2.5.7 Dragging Movements](https://www.w3.org/TR/WCAG22/#dragging-movements) | The row follows the finger and is let go: it is dragged. A single pointer without dragging has to do the same |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | A stop that can be operated has a name |

No criterion asks for custom actions. The Android and iOS pages ask for them;
the iOS page gives no WCAG criterion for them ("N/A").

**2.5.1 and 2.5.7 both.** Understanding 2.5.1 takes a swipe as path-based when
the path between its start and end counts. A `Dismissible` takes a movement
only if it is mostly sideways, and a row that is dragged back is not
dismissed, so it is a drag that ends past a line. A button meets both, so
nothing here depends on which of the two it is.

## 4. Source requirements

| # | Requirement | Source | Counted on |
| --- | --- | --- | --- |
| R1 | Each function of a swipe or drag also has a visible control that works with a single tap. The actions menu does not count as that control | [iOS SwiftUI: Swipe Actions](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SwipeActions.md) and [Accessibility Actions](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AccessibilityActions.md); [Understanding 2.5.1](https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures.html) and [2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) | all |
| R2 | Each function works from the keyboard | [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html); iOS Swipe Actions | all |
| R3 | The row offers its functions as named custom actions | iOS Accessibility Actions; [Android Compose](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/interactions/CustomAccessibilityActions.md) and [Android Views](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/CustomAccessibilityActions.md): Custom Accessibility Actions | all: it is what the technique is |
| R4 | Each action's label says what it does, and each button's name also says to which item | The same three; iOS Swipe Actions, for the buttons | all |
| R5 | The actions are on the stop that reads the row, not on another | Android Compose and Views: the actions go on the merged card or list item; 4.1.2 | where there are actions |
| R6 | The row's own buttons stop being stops of their own for the screen reader, and can still be tapped and reached with the keyboard | Android Compose and Views, as a step of the technique | no platform: measured, and left out |

**R6 is left out on purpose.** The Android pages call it a required step, and
its aim is fewer stops: one for each row in place of three. Flutter can do it:
with `ExcludeSemantics` round the buttons (probe p12) a row is one TalkBack
stop with its actions, and the buttons are still tapped and reached with Tab.
But they are then silent. With TalkBack on, Tab went through all six buttons
and TalkBack said nothing at any of them; with the buttons in the tree (p11)
it read each one. So the saving for someone who swipes is paid for by someone
who uses TalkBack with a keyboard: a focused button that nothing names, which
is what 4.1.2 is about. On the web the page has no actions to take the
buttons' place. The examples keep their buttons in the tree. Whether a native
Android screen built by these pages is silent in the same way was not
measured. This is a project decision for the owner to confirm.

Met by the good examples:

| | Web | Android | iOS (expected, not run) |
| --- | --- | --- | --- |
| R1 a visible control | yes | yes | yes |
| R2 keyboard | yes; `good-cupertino` with Space, not Enter (FL-002) | yes | yes |
| R3 named actions | **no** ([FL-022](../flutter-limitations.md#fl-022)) | yes | yes |
| R4 labels | the buttons yes; there are no actions | yes | yes |
| R5 on the row's stop | no actions | yes | yes |
| R6 one stop (not counted) | no | no: see above | no |

Flutter references for the mechanisms used:

- [`CustomSemanticsAction`](https://api.flutter.dev/flutter/semantics/CustomSemanticsAction-class.html) and [`customSemanticsActions`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/customSemanticsActions.html), a parameter of `Semantics`
- [`Dismissible`](https://api.flutter.dev/flutter/widgets/Dismissible-class.html) and its `confirmDismiss`

### 4.1 Who in the SDK adds custom actions (source read)

`customSemanticsActions` is set in one place in the widgets, Material and
Cupertino libraries: `widgets/reorderable_list.dart`, for a reorderable
list's Move actions ([FL-810](../flutter-limitations.md#fl-810),
[FL-811](../flutter-limitations.md#fl-811)). `ListTile` adds none, and
Cupertino has no widget for swipe actions.

`Dismissible` adds none either, and is not without actions all the same. Its
`GestureDetector` gives its node two semantic scroll actions, each of which
drags the row by 80% of its width, past the 40% at which it is dismissed
([FL-920](../flutter-limitations.md#fl-920)). A `SnackBar`, which is built on
a `Dismissible`, adds `Semantics(onDismiss:)` by itself; a `Dismissible` on
its own has no such action.

## 5. Examples

Three trails, each with its name and a line that says its state. What can be
done with one: mark it as walked, and save it. A visible line below, a live
region, says what the last change did.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A list that is swiped: the swipe marks a trail, two buttons in the row mark and save it, and the row has both as named actions | `Semantics(container: true, customSemanticsActions:)` round a `Dismissible` round a `ListTile` with two `IconButton`s; `confirmDismiss` makes the change and returns false, so that the row stays | R1 to R5; R3 and R5 not on the web |
| `good-cupertino` | Cupertino | The same with Cupertino's tile and buttons | `CupertinoListTile`, `CupertinoButton`; the swipe is a `Dismissible`, as Cupertino has none of its own | the same, Enter on the web left out |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-swipe-only` | A `Dismissible` as it comes: nothing but the swipe removes a trail, and nothing names it | R1, R2, R3 | 2.1.1, 2.5.1, 2.5.7 |
| `bad-actions-only` | `good-material` without its buttons: what the actions do has no visible control | R1, R2 | 2.1.1, 2.5.1, 2.5.7 |
| `bad-unnamed-stop` | The actions go round a `Card`, which makes a node of its own, so they are on a node with no name, and the trail's own node has no actions | R5 | 4.1.2, on Android and iOS: see below |

`bad-swipe-only` breaks three requirements with one missing thing: the swipe
has no alternative of any kind. It also shows what FL-920 does: on Android
TalkBack's gesture for scrolling a list, made on a trail, removes the trail.

**`bad-unnamed-stop`** offers a screen reader something to operate that has no
name, which is 4.1.2's subject. Android's tree has the node, can be focused
there, and performs its actions. What is heard is another thing: TalkBack
never stopped on such a node (probe p02), so nobody is told of the actions.
On iOS VoiceOver did stop on the same kind of node in
[I13's probe](../evidence/probes/i13/README.md), "Actions available" with no
name; in this example that has not been run. The buttons still do everything,
with their names, in both.

On the web `bad-unnamed-stop` shows no defect,
since no actions reach the page: it is right there but for what every example
lacks.

### Not built

- **A swipe that removes the row, with its button and its action.** What is
  hard about it is where focus goes afterwards, which is
  [I03](I03-focus-management.md)'s. The probe has it (p05, p08).
- **The row as one TalkBack stop**, with its buttons hidden: R6 above.
- **A menu button in the row** in place of two buttons: [C14](C14-menu-button.md).
- **Actions on a row that is a button itself.** They are on its node, like
  these (probe p15).

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | As Android and as iOS: each row's whole node, with its named actions and its scroll actions; what each action does, and that its name follows the state; the swipe; each button by tap, Enter and Space; the Tab order; the guidelines in light and dark; 200% text at 320 by 640; the focus outline; each bad example's defect, and that nothing else is wrong with it |
| L3 web | In Chromium, and run by hand in WebKit on 2027-01-02: each row and its buttons; that no named action and no scroll action is anywhere in the page (written to fail when FL-022 is fixed); click, tap, Enter, Space and the swipe; that nothing but the swipe works in the two examples without a control |
| L3 Android | Each row's node, its named actions by label and its scroll actions; each named action performed; each scroll action performed (FL-920); the buttons by tap and by Tab and Enter; the swipe; the two nodes of `bad-unnamed-stop` |
| L3 iOS | **Written, not compiled and not run.** Each row's element and the buttons; tap, Space, swipe. XCUITest cannot read or perform custom actions |
| L4 TalkBack | Each example: the trail Mill path, whole. Where it has named actions, Save performed with TalkBack's focus on the row, and that the focus stays; in `good-material` a scroll action too; the trail's first button. TalkBack's own gestures and menu were used in the probe only |
| L4 VoiceOver iOS | **Written, not run.** The row with "Actions available", the first button, its double tap |
| L4 VoiceOver web | **Written, not recorded.** The first button and its activation; the walk of the two examples with no control. What a row expects was written from I13's recordings of the same kinds of stop, and the first recording may change it |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/i05](../evidence/probes/i05/README.md), with its fixtures and
the output of each platform.

1. **A `Dismissible` is not without actions, and nobody is told** (FL-920).
   TalkBack's one-finger gesture for scrolling a list, right and then left,
   removed the trail it was made on. TalkBack reads that trail as it reads one
   that cannot be swiped, and its menu has no "Actions" for it.
2. **The named actions go outside the `Dismissible`.** The other way round the
   row is two nodes.
3. **A removed row sends TalkBack to the top of the screen**, whatever removed
   it, so the good examples' swipe changes the row and lets it slide back.
4. **TalkBack never stops on actions with no name** (`bad-unnamed-stop`), so
   on Android the mistake cannot be heard.
5. **Hidden buttons are silent Tab stops** (R6, section 4).
6. **Each test class has to leave the rows alone when it scrolls the page.** A
   row is a scrollable node on Android, and the shared `scrollToEnd()` scrolls
   the first one it finds: on a page that fits the screen it would have marked
   a trail as walked.

**Not done yet.** TalkBack's Actions entry was seen in its menu and not
opened, so the names in it are Android's tree's. iOS, all of it: the test class has not been compiled, and
VoiceOver was not run. VoiceOver on the web. Android before 17; Switch Access,
Switch Control, Voice Access and Voice Control; iOS's Full Keyboard Access,
whose Tab and Z opens the same actions; a real hardware keyboard on Android
and iOS; right-to-left.
