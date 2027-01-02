# I06 Action labels: probe (Flutter 3.47.5, 2027-01-02)

What `Semantics(onTapHint:, onLongPressHint:)` does round each kind of
widget, and what becomes of a label that changes, before the examples were
written. iOS and VoiceOver were not measured: Xcode could not be used.

The probe app (`probe.dart.txt`, run as `lib/probe.dart`) has 31 fixtures,
each a control named "Control pNN" with its count of taps and holds as text.
Unless it says otherwise the labels are "open message" and "select message".

## Files

| File | What |
| --- | --- |
| `android-tree.txt` | `ProbeI06Test.kt.txt`, run by `probe_android.py.txt`: class, name and both labels of each control (p01 to p29), as it opens and after a click, a long click and a second click |
| `android-taken.txt` | The same for p14, p30 and p31, whose labels are taken away |
| `android-talkback.md`, `android-talkback-markers.txt` | The same class with TalkBack on: each control, and where it changes, again after a click and a stop on its count. Most `-control` rows are empty, because TalkBack had put its focus on the control by itself as the screen opened |
| `android-talkback-opening.md` | What it said then, from the same run's log, by `opening_speech.py.txt` |
| `web.txt` | `i06_probe.spec.js.txt` with `i06probe.config.js.txt`, Chromium: each control's element, and every word of a label that is anywhere in the page (p01 to p29) |
| `widget-test.txt` | `probe_test.dart.txt`: the labels in the framework's tree, and what was sent to the engine in the same update. At its end `probe_ids_test.dart.txt` |

## Results

| Question | Answer |
| --- | --- |
| Does a label round the widget reach its action? | `FilledButton`: only merged (p01, control p02). `IconButton`: merged (p09). `ListTile` and `InkWell`: merged or not (p03 to p06). `CupertinoButton`, `CupertinoListTile`: not merged (p07, p08). `SwitchListTile` and `Card`, not merged: no (p23, p28); TalkBack says "toggle" for the switch. `PopupMenuButton`: merged (p29) |
| What does TalkBack say? | "Double-tap to open message. Double-tap and hold to select message", one utterance after the name and the role. With no labels "Double-tap to activate. Double-tap and hold to long press" (p20) |
| A label that repeats the gesture (p18), a sentence (p19), capitals (p27)? | Said as written: "Double-tap to double-tap to open message", "Double-tap to Opens the message.", "Double-tap to Open this message" |
| A label with no action? | Text with both labels has no action and no label (p15); a button with `onPressed` only has no long-click action (p16); a disabled one has neither (p17) |
| Labels that change alone? | Not sent: "resume" stays after every change, on a merged `FilledButton` (p10) and on a `ListTile` with no merge (p11), in the tree and in what TalkBack says |
| Labels that change with something else on the node? | Sent: with the row's text (p12), with a `toggled` state (p13), with the text merged with an `ExpandIcon` (p25) |
| A label that is taken away? | Stays, though the node is sent (p30, p31). Gone only where the framework made a new node (p14; its id changes, `widget-test.txt`) |
| Widgets with labels of their own? | `ExpansionTile` keeps its own whatever is round it (p21). Round a merged `ExpandIcon` the outer label wins (p22); an `ExpandIcon` in no merge has no label on its button, its own lost (p26) |
| The web? | No label in the page. The few words `web.txt` lists come from elsewhere: "Paused" in the row's text (p12, p14), `ExpansionTile`'s own hint (p21), `aria-expanded` (p29). The role and the name are as without a label |

Limitations from it: FL-280 (cause found), FL-040 (extended), FL-910, FL-911
and FL-912.
