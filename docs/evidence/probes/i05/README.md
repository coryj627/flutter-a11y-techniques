# I05 probe: where named actions and a swipe's own actions end up

Run on 2027-01-02, Flutter 3.47.5, before the I05 examples were settled. The
fixtures are `probe.dart.txt`, a second entry point and not part of the app.
iOS was not run.

## Fixtures

Three trails. Each fixture has a button "Before pNN", the control, a button
"After pNN", and lines the tests read: what was done last and by what, the
trails that are left, and what has Flutter's keyboard focus.

| # | Fixture |
| --- | --- |
| p01, p10, p11 | `Semantics(container: true, customSemanticsActions:)` with Save and Remove, round a `ListTile`, a `CupertinoListTile`, a `Row`, each with buttons in it (p10 has one) |
| p02, p22 | The same round a `Card`; in p02 its tile has an `onTap` |
| p03 | The actions on the title's `Text` only, with no container |
| p12 | p11 with the buttons in `ExcludeSemantics`: the Android reference pages' pattern |
| p15, p20 | The actions round a `ListTile` with an `onTap` (p15), and alone (p20) |
| p04 | `Dismissible` as it comes, round a `ListTile` |
| p05 | p04 with a button for it in the row |
| p06, p16, p13 | `direction:` end to start, vertical, and none (the control) |
| p09, p19 | `confirmDismiss` that changes the trail and returns false; a dismiss threshold of 0.9 |
| p14, p18 | `Dismissible` round a `Row`, and round a `ListTile` with an `onTap` |
| p07, p17 | `Dismissible` outside, the named actions inside |
| p08, p21 | The named actions outside, `Dismissible` inside; p21 with `confirmDismiss` and a label that follows the state |

## How to read the files

| File | What |
| --- | --- |
| `flutter_test.txt` | `i05_probe_test.dart.txt`, as Android and as iOS: each row's semantics, each action performed, each trail's text afterwards |
| `web.txt` | `i05_probe.spec.js.txt` with `i05probe.config.js.txt`, in Chromium and WebKit: each row's elements, the Tab stops, a mouse swipe |
| `android-tree.txt` | `ProbeI05Test.kt.txt`, run by `probe_android.py.txt` on the Android 17 emulator: the nodes with their actions, and each action performed |
| `android-talkback.md`, `android-talkback-markers.txt` | TalkBack's speech per marker, and where its focus was |

## Findings

1. **A `Dismissible` has actions, and no name for them** (p04, p05, p09,
   p14, p18). Its node has a scroll action each way. Android's forward one
   drags the row as a swipe to the left does, its backward one as a swipe to
   the right, and each dismisses the row. Nothing is added to the
   name, no hint, no control, and the keyboard never stops there.
2. **TalkBack's own gestures perform them.** On p04, p08 and p16 one finger
   moved right and then left, and on p04 left and then right, on the touch
   screen (`touch-...` in the markers): Mill path was removed each time. That
   is TalkBack's gesture for scrolling a list. The controls in the same run: a
   single swipe to the right moved to the next trail, and on p13
   (`direction: none`) the gesture changed nothing.
3. **TalkBack says nothing of it beforehand.** It reads p04 exactly as p13,
   "Mill path 4 km", with no "Actions available", and its menu, opened with
   three fingers, has no "Actions" on p04 and has it, first, on p01 and p08.
   The entry was not opened.
4. **Both actions are there when one way only dismisses** (p06), and past a
   threshold of 0.8 (p19), where performing them, one at a time, does nothing.
5. **With the named actions outside (p08, p21) the row is one node**: name,
   named actions and scroll actions. With the `Dismissible` outside (p07,
   p17) the scroll actions stay on an outer node with no name, on which
   TalkBack does not stop.
6. **A child with a node of its own takes the name away from the actions**
   (p02, p22). Walking with TalkBack's next and previous keys (p02) it never
   stops on the node that has them, and reads the trail without "Actions
   available". Put there by the test, it says nothing.
7. **Named actions work, and TalkBack stays on the row** (p01, p08, p21),
   also where the action's own label changes. It says the status line.
   When an action, a button or a scroll removes the row, its focus goes to the
   first control on the screen.
8. **Buttons hidden from TalkBack are silent Tab stops** (p12). With TalkBack
   on, each of the six buttons takes Flutter's keyboard focus in turn, and
   TalkBack says nothing and stays where it was. The control, p11, with the
   buttons in the tree, has each one read. Whether a native Android screen
   built in the same way is silent too was not measured.
9. **Web: nothing of either kind of action is in the page**, in Chromium and
   WebKit. In p12 the hidden buttons are not in the page, and Flutter's focus
   goes through them all the same.

Not usable: the last words in a `touch-` row of `android-talkback.md` ("Nothing
changed yet / Flutter A11Y Techniques / Before ...") are the next fixture
opening. In `web.txt` the mouse swipe on p08 did nothing in WebKit; why was
not found. I05's web spec, run by hand in WebKit, swipes `good-material`,
the same arrangement, and has it working.
