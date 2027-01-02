# C15 probe: what Flutter's MenuBar gives, and what the keyboard does with it

Run on 2027-01-01 and 2027-01-02, Flutter 3.47.5, before the C15 examples were
final. The fixture is `probe.dart.txt`, a second entry point and not part of
the app: fourteen fixtures, `b01` to `b14`, one per route. Each screen has a
button Before, the bar, a text field Note, a button After, and lines that say
what was chosen, which menus are open and what has Flutter's keyboard focus.

The bar: File (New; Save with Ctrl+S shown; Export, a menu of PDF and Plain
text; Print; Close, disabled), View (Zoom; Grid, a checkbox item; Small and
Large, radio items) and Help, an item in the bar itself.

| # | The bar |
| --- | --- |
| b01 | As `MenuBar` makes it |
| b02 | `MenuAcceleratorLabel` for every label |
| b03 | F10 in the `ShortcutRegistry` calls `SubmenuButton.controller.open()` |
| b04 | F10 calls `MenuBar.controller.open()` |
| b05 | F10 calls `requestFocus()` on File's `focusNode` |
| b06 | A name round the bar |
| b07 | The menu roles round Flutter's widgets by hand, and F10 |
| b08 | `semanticsLabel` on Save, and F10 |
| b09 | Nine menus, and F10 |
| b10 | F10, and `autofocus` on the first item of each menu |
| b11 | F10 through `CallbackShortcuts` round the page |
| b12 | F10, and a `PopScope` that closes the menus on Back |
| b13 | F10, with no item in the bar itself |
| b14 | b13 with `autofocus` on the first items |

How each platform was looked at, and the raw output:

- **Widget tests** as Android, iOS, macOS and Linux: `probe_test.dart.txt`,
  output `widget-test.txt`. Round 2, on the finished example, F10 with another
  screen or a dialog on top and a right-to-left layout: `probe2_test.dart.txt`,
  output `widget-test-round2.txt`. That output is from before the example let
  go of F10 under another route, and is the reason that it does.
- **Web**: a release build with a throwaway Playwright spec
  (`c15_probe.spec.js.txt`, `c15probe.config.js.txt`). Keys in Chromium and
  WebKit, each reporting a Mac and reporting Linux: `web-keys.txt` (160
  passed; the four tree tests at its end failed because the script could not
  find the menu names, and were run again once that was mended). The
  elements and Chromium's accessibility tree: `web-tree.txt`. Round 2, where
  focus is after a click, and Back: `web-round2.txt`.
- **Android** (Android 17 emulator): `ProbeC15Test.kt.txt`, run by
  `probe_android.py.txt`. Tree and keys: `android-tree.txt`. TalkBack:
  `android-talkback.md`, its stops in `android-talkback-markers.txt`. Round 2,
  Alt held before the letter, and keys with TalkBack on: the files that end in
  `-round2`. Alt with F did nothing, and F10 with TalkBack on did something
  only now and then, so:
  - Round 3 (`-round3`): every key as it reaches Flutter (the `C15KEY` lines),
    and what Android's key maps give for F and for Alt with F. With Alt, F has
    no character, on all of the emulator's input devices.
  - Round 4 (`-round4`): which Android view has input focus, with TalkBack off
    and on. F10 was lost where the window was in touch mode and no view had
    focus, in both, and worked everywhere else. TalkBack was not the cause.
- **Round 5** (2027-01-02, after the first review): how far F10 and the Alt
  letters reach. Seven ways to put F10 on a page, in widget tests as Linux and
  Android: `probe3_test.dart.txt`, output `widget-test-round5.txt`. In each
  line, `menus[New]` is an open menu, and `(hidden)` one behind something. The
  names: `bare`, `focus`, `focusSkip`, `scopeClosed`, `scopeParent` and
  `scopeRoute` are `CallbackShortcuts` with nothing more, with a `Focus`, with
  one that Tab skips, and with a `FocusScope` whose edge is the default,
  `parentScope`, or the route's; `appRegistry` is the app's
  `ShortcutRegistry`, with nothing that lets go of the key. Two of its tests
  end as failed: that is the registry's debug check.
  The example's first version, which did let go of it by the route's state,
  under a dialog of an outer `Navigator` and in two tabs:
  `probe3-first-version_test.dart.txt`, the last lines of the same output.
  On the web (`probe-round5.dart.txt`, `c15_probe5.spec.js.txt`, output
  `web-round5.txt`; Chromium and WebKit): F2 as the key, and whether a press of
  Tab is left to the browser. `closed` is the default scope: it never is.
  `f2` (the route's edge) is as `plaintop` (no scope). `nested` and `plain`,
  a page in a `Navigator` inside the app's with and without the scope, are
  alike too, and in both Shift+Tab is never left to the browser: that is
  Flutter's, and not of the menu bar.
  A `FocusScope` with `parentScope` was the example for one build: in Chromium
  it took every Tab.
- **Round 6** (2027-01-02, after the second review): where Tab and the arrow
  keys go at the edges of the page, for each thing a route can say of them, with
  three ways to put focus in the page, against the same page with none:
  `probe4_walks_test.dart.txt`, output `widget-test-round6.txt`. A scope that
  asks the route differs in six walks of 120, a `Focus` in none, and the scope
  with `skipTraversal` in eleven, where Tab is lost for good after one round.

Not covered: iOS, and any screen reader on the web.
