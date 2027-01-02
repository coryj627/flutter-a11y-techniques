# Spec: C15 Menubar

Status: Draft 1 (2027-01-02), written with the build. Wave 9 (batch 10,
issue 93). Flutter pin: 3.47.5. **Not done yet:** the iOS test class is
written and has never been compiled or run, and VoiceOver on the web has not
been recorded.

A menu bar is a row of menus that stays on the screen: File, View. This
technique is about the bar: how it is reached, how the keys move along it and
into its menus, and what says that it is one.

[C14](C14-menu-button.md) measured a menu on a button of its own, and what is
the same here is linked and not measured again. [C16](C16-toolbar.md) is a row
of plain buttons. `PlatformMenuBar` is drawn by the host, on macOS only, which
is no platform of this catalog.

## 1. Rule

A menu bar can be opened from the keyboard, and the user is told how. The
arrow keys go along the bar and through its menus, and Escape closes them.
Each of its buttons says what it is, that it opens a menu, and whether the
menu is open; each item says what it is, and whether it is checked or cannot
be used. The bar has a name.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation, **not measured yet** | Limitation |

These are proposals: the owner confirms them.

**The keyboard is not the reason.** No button of a closed `MenuBar` takes
keyboard focus ([FL-945](../flutter-limitations.md#fl-945)), so a bar used as it comes fails 2.1.1. There is a way
in through documented parts of the framework: a key in the `ShortcutRegistry`
that opens the first menu through its `SubmenuButton.controller`. It works in
Chromium, in WebKit (the probe) and on Android, and in the widget tests as
iOS. What is left has no workaround through the widgets' parameters:

- **Web.** No `menubar`, `menu` or `menuitem` role (R1, R2; [FL-023](../flutter-limitations.md#fl-023)), and no
  `aria-haspopup` (R3; [FL-775](../flutter-limitations.md#fl-775)). The browser's Back leaves the page with a menu
  open ([FL-481](../flutter-limitations.md#fl-481)), and some of the keys differ from the pattern (section 4).
- **Android.** The bar's buttons and the plain items have no role: each is a
  `View` with a click action (R2; [FL-023](../flutter-limitations.md#fl-023)). Nothing says that a button opens a
  menu (R3; [FL-775](../flutter-limitations.md#fl-775)), TalkBack stays on the button when the menu opens (R11),
  and Back leaves the screen (R12; [FL-481](../flutter-limitations.md#fl-481)). Measured on Android 17.
- **iOS.** Not measured for this technique. It rests on two probes of the same
  widgets: in batch 0's, VoiceOver read a `MenuBar`'s "File" and "Help" with
  no "Button"; in C14's, the same item widgets were static text, and no value
  says whether a menu is open ([FL-260](../flutter-limitations.md#fl-260), [FL-776](../flutter-limitations.md#fl-776)). The iOS test class expects
  this, and its first run decides.

**If Android and iOS were judged otherwise.** No reference document for
Android or iOS has a menu bar. If the button role were not counted there
because of that, Android would still be a limitation for R11 and R12, as C14
is, and iOS for R3's open state. "Applies" would need all of these set aside.
"Not applicable" would be wrong: `MenuBar` runs on a tablet with a keyboard,
and its commands have to be reached there as anywhere.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) (A) | Every command of the bar must be usable from a keyboard. [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) does not ask that the Tab key be the way, and wants authors to think of how users find out about other keys |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) (A) | The bar's buttons and items are controls: each needs a name, a role and its states |

`bad-no-shortcut` fails 2.1.1 on every platform it was measured on.
`bad-accelerators-only` fails it on Android ([FL-952](../flutter-limitations.md#fl-952)) and wherever Flutter has
no accelerators: on iOS, and in a browser on a Mac. On the web
4.1.2 is not claimed to fail: "button" is a role that says what the control
does, if not that it is of a menu. On Android and iOS the missing role is a
gap in 4.1.2 that no parameter of the widgets closes.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The bar has the `menubar` role and a name | [APG: Menu and Menubar](https://www.w3.org/WAI/ARIA/apg/patterns/menubar/); [MDN: menubar](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menubar_role) |
| R2 | Every button and item has a role: in ARIA `menuitem`, `menuitemcheckbox`, `menuitemradio` in a `menu` | 4.1.2; APG; MDN: [menu](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menu_role), [menuitem](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menuitem_role), [menuitemcheckbox](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menuitemcheckbox_role), [menuitemradio](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/menuitemradio_role) |
| R3 | A button that opens a menu says so, and says whether the menu is open | 4.1.2 (the state); APG (`aria-haspopup`, `aria-expanded`); [Android: Dropdown menus](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/DropdownMenus.md) |
| R4 | A checkbox or radio item says whether it is checked; a disabled item says that it is | 4.1.2; APG |
| R5 | There is a way to open the bar with a keyboard | 2.1.1; APG (Tab) |
| R6 | The page says which key that is, where it is not Tab | [Understanding 2.1.1](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html) (advice) |
| R7 | The bar is one Tab stop, and Tab leaves it | APG; MDN |
| R8 | Right and Left go along the bar; Down goes into a menu and, with Up, along it; Right and Left go into and out of a menu in a menu; Home and End go to the ends; disabled items take focus | APG; MDN |
| R9 | Enter chooses an item, or opens a menu with focus on its first item | 2.1.1 (choosing); APG |
| R10 | Escape closes the menu with focus and goes back to the item it came from | APG |
| R11 | When a menu opens, a screen reader goes into it | [iOS: Menus](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Menus.md); Android: Dropdown menus. C14's R7 |
| R12 | Back closes the menu, not the screen | C14, for a menu on a button ([FL-481](../flutter-limitations.md#fl-481)) |

The Android and iOS reference repositories of this project have no menu bar
page. As in [I16](I16-breadcrumb.md) (its section 4):

- **Counted on every platform**, because WCAG asks for them of any control:
  a role for each button and item, whatever it is called (R2), the open,
  checked and disabled states (R3, R4), the way in and choosing (R5, R9).
- **Counted on Android and iOS** from their documents on menus, as C14 counts
  them: R11, and on Android R12.
- **Counted on the web only**, because only the APG and MDN ask for them: the
  ARIA roles by name (R1, R2), `aria-haspopup` (R3), and the keys in R7, R8
  and R10.

Met by the good examples:

| | Web (Chromium) | Android 17 | iOS |
| --- | --- | --- | --- |
| R1 the name | yes, a named `group` | yes, a stop of its own in TalkBack | not measured |
| R1 `menubar` | **no** ([FL-023](../flutter-limitations.md#fl-023)) | not counted: no | not counted |
| R2 roles | **no**: `button`, `checkbox`, `radio`; each has a role, none is a menu's | checkbox and radio items yes; the others **no**, none ([FL-023](../flutter-limitations.md#fl-023)) | expected **no** (batch 0, C14) |
| R3 opens a menu | **no** ([FL-775](../flutter-limitations.md#fl-775)) | **no** ([FL-775](../flutter-limitations.md#fl-775)) | expected **no** |
| R3 open or not | yes | yes | expected **no** ([FL-260](../flutter-limitations.md#fl-260)) |
| R4 checked, disabled | yes | yes | not measured |
| R5 the way in | yes, F10; Tab does not ([FL-945](../flutter-limitations.md#fl-945)) | yes, F10 | F10 in the widget tests as iOS only |
| R6 told | yes | yes | yes |
| R7 one stop, Tab leaves | **no**: no stop when closed; open, Tab goes round inside ([FL-945](../flutter-limitations.md#fl-945), [FL-781](../flutter-limitations.md#fl-781)) | not counted: the same | not counted |
| R8 along the bar, into and along a menu, in and out | yes; the bar wraps, a menu does not | yes | widget tests as iOS |
| R8 Home, End, disabled items | **no** ([FL-782](../flutter-limitations.md#fl-782), [FL-949](../flutter-limitations.md#fl-949)) | not counted: no | not counted |
| R9 Enter and Space choose | yes; a checkbox or radio item closes the menus too | yes | widget tests as iOS |
| R9 Enter on a bar button goes into the menu | **no**, it closes it ([FL-951](../flutter-limitations.md#fl-951)); Down goes in | not counted: no | not counted |
| R10 Escape | **no**: it closes every menu and leaves the bar ([FL-948](../flutter-limitations.md#fl-948)) | not counted: the same | not counted |
| R11 | not counted | **no**: TalkBack stays on the button and says "fully expanded" | not measured |
| R12 | **no** ([FL-481](../flutter-limitations.md#fl-481)) | **no** ([FL-481](../flutter-limitations.md#fl-481)) | iOS has no Back key |

The web's R12 has no source that asks for it; it is listed because it was
measured.

Flutter references for the mechanisms:
[MenuBar](https://api.flutter.dev/flutter/material/MenuBar-class.html),
[SubmenuButton](https://api.flutter.dev/flutter/material/SubmenuButton-class.html),
[MenuItemButton](https://api.flutter.dev/flutter/material/MenuItemButton-class.html),
[CheckboxMenuButton](https://api.flutter.dev/flutter/material/CheckboxMenuButton-class.html),
[RadioMenuButton](https://api.flutter.dev/flutter/material/RadioMenuButton-class.html),
[MenuAcceleratorLabel](https://api.flutter.dev/flutter/material/MenuAcceleratorLabel-class.html),
[ShortcutRegistry](https://api.flutter.dev/flutter/widgets/ShortcutRegistry-class.html).

## 5. Examples

One plan of a garden: a bar named "Plan menus" with File (New; Export, a menu
of PDF and Plain text; Print; Close, disabled) and View (Grid, a checkbox
item; Small and Large, radio items), a line that says what was last chosen,
and a button, Share.

### Good

| Slug | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- |
| `good-shortcut` | F10 opens File with keyboard focus on it, and closes the bar again; a line of text says so | `ShortcutRegistry.addAll` while this screen is the one on top, a `PopScope` that lets go of it on the way out, `SubmenuButton.controller`, `MenuBar.controller` to close; a name from `Semantics(label:)`; a focus line from a `MenuButtonTheme` ([FL-430](../flutter-limitations.md#fl-430)) | R1 (the name), R3 (the state), R4, R5, R6, R8 and R9 in part |
| `good-accelerators` | The same, and Alt with a letter on Windows and Linux | `MenuAcceleratorLabel` for every label, and F10 | the same |

They are good in that they fill the gap that has a documented filling. On every
platform they fall short where section 4 says "no".

### Bad

| Slug | Defect | Fails |
| --- | --- | --- |
| `bad-no-shortcut` | No key opens the bar. This is what `MenuBar` does by default | 2.1.1 |
| `bad-accelerators-only` | Alt and a letter are the only keys. Flutter turns them off on iOS and macOS, and on Android they never match ([FL-952](../flutter-limitations.md#fl-952)) | 2.1.1 on Android and iOS, and on the web in a browser on a Mac; none in a browser on Linux |

Each differs from its good twin in the F10 key and the line that names it, and
in nothing else: the tree of the bar is the same, which every layer asserts, and
so is the line that shows keyboard focus.

### Not built

- **Roles by hand.** They work in Chromium's tree, and on Android they take
  "Check box" and "Radio button" out of TalkBack's speech ([FL-023](../flutter-limitations.md#fl-023)). They would
  be a mechanism of the project's own.
- **A command in the bar itself**, as Help often is: an arrow key that goes to
  it closes the bar ([FL-946](../flutter-limitations.md#fl-946)).
- **`autofocus` on the first item**, which C14's menus have and which takes
  TalkBack into the menu: with a menu in the menu, the first tap on that one
  then does nothing ([FL-947](../flutter-limitations.md#fl-947)).
- **Back closes the menus**, with `PopScope`: measured as working ([FL-481](../flutter-limitations.md#fl-481)).
  C14 left it out as hand-built, and so does this.
- **Shortcuts shown in an item** (`MenuItemButton.shortcut`): measured in
  section 7.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | As Android, iOS, macOS and Linux: the guidelines in light and dark, closed and with each menu open (but for the disabled Close's contrast, [FL-009](../flutter-limitations.md#fl-009)); at 200% text on 320 by 640 nothing overflows and every item can be tapped; the whole bar's tree; Tab past the closed bar both ways; F10, also before anything has focus, behind a dialog, and after the screen is gone; Alt and a letter, as Android with no character, as the emulator sends it; every key of R8 to R10; the tap action, a tap outside, Back. What focus draws on File, every item and Share, in pixels, 3:1 or more, light and dark. `MenuBar` by itself, under Material 3 and Material 2: the focus tint ([FL-430](../flutter-limitations.md#fl-430)), [FL-945](../flutter-limitations.md#fl-945), [FL-946](../flutter-limitations.md#fl-946), [FL-947](../flutter-limitations.md#fl-947), [FL-950](../flutter-limitations.md#fl-950) |
| L3 web (Chromium) | The same, with the browser reporting a Mac and reporting Linux for the way in. No `menubar`, `menu` or `menuitem` role and no `aria-haspopup`, so that the test fails when Flutter gives them. A click with no pointer, as a screen reader makes. Browser Back |
| L3 Android | Class, name, state and click action of every part; Tab, F10; that Alt held and a letter does nothing (written to fail when it does); the keys; both Backs |
| L3 iOS | **Written, never compiled or run.** The tree, F10, the arrow keys, Escape, and that no key opens the bad examples |
| L4 TalkBack | The bar, its buttons before and after the click action, and every item, as whole utterances. The bad examples' defect is of the keyboard and is not heard |
| L4 VoiceOver iOS | **Written, never run.** File, File once opened, and its items |
| L4 VoiceOver web | **Written, not recorded.** F10, Down twice, Escape; then VO-Space on File. Every expected phrase is a forecast (`web_tests/vo/c15_vo_walks.js`) |

## 7. What the build found (Flutter 3.47.5)

The probe is in [evidence/probes/c15](../evidence/probes/c15/README.md).

- **Where focus goes.** F10, a click, a tap and a screen reader's activation
  all leave keyboard focus on File, not on its first item; Down goes in. When
  the bar closes, focus goes back to the control that had it, a text field
  included.
- **On Android F10 is lost in touch mode.** After the screen has been touched,
  Android can leave Flutter's view without input focus, and then F10, the
  arrow keys and Escape do not reach Flutter. One Tab leaves touch mode, and
  F10 works after it. TalkBack makes no difference: with it on, TalkBack
  follows keyboard focus to File ("fully expanded. / File") and with Down to
  New. The tests turn touch mode off first.
- **Accelerators** ([FL-952](../flutter-limitations.md#fl-952)). The widget tests first had Alt and F open File as
  Android, and on the emulator nothing happened: the test gives the letter its
  character, and Android does not.
- **A shortcut shown in an item** is part of its name: "Save Ctrl+S" on
  Android and on the web reporting Linux, "Save" and the two Mac signs on the
  web reporting a Mac. TalkBack says "Save Ctrl+S". With
  `MenuItemButton.semanticsLabel` "Save, Control S" it says that. The shortcut
  is not handled by the item: the app has to register it.
- **An open menu is not modal.** The page behind it stays in the tree, and a
  tap there closes the menus. On the web the menu is owned by its button's
  wrapper (`aria-owns`), so it comes after its button in the tree.
- **Material 3.** The examples and every device test are under Material 3, the
  app's theme. With `useMaterial3: false` only `MenuBar` by itself was
  tested, in widget tests.
- **A narrow screen.** A bar of nine menus scrolls sideways at 320 wide, and
  keyboard focus brings each menu into view (widget tests; on Android the keys
  reached all nine).
- **A right-to-left layout.** The bar's order is mirrored, and so are Left and
  Right, in the bar and into and out of a menu (a widget test probe only).
- **An item above the disabled one.** Print is in File so that Down from
  Export has somewhere to go ([FL-950](../flutter-limitations.md#fl-950)).

## 8. Decisions

Mine as the builder, 2027-01-02, for the principal and the owner to confirm:

- F10, because it is the key that Windows and Linux programs use for their
  menu bar. The APG names Shift+F10 and Alt+F10 in an example only, and leaves
  the key open.
- The entry in the registry is held only while the screen is the one on top.
  Without that, F10 opened the menus behind a dialog and took focus, and a
  second screen with the same key failed the registry's debug check, going
  there and coming back.
- Statuses: limitation on all three platforms (section 2).

## 9. Custom solutions

None flagged. Both good examples are **borderline** in
[custom-solutions.md](../custom-solutions.md#c15-menubar), because the F10 key
is the app's own, and the owner decides:

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-shortcut` | One key: F10, registered with `ShortcutRegistry.addAll` while the screen is the one on top and let go of by a `PopScope` on the way out, calls `SubmenuButton.controller`'s `open()`. The bar, its focus and its keys are Flutter's | `MenuBar` | The closed bar takes no keyboard focus ([FL-945](../flutter-limitations.md#fl-945)) | R5, R6: 2.1.1, APG Menu and Menubar | borderline |
| `good-accelerators` | The same key; `MenuAcceleratorLabel`, a documented widget, for every label | `MenuBar` | The same, and accelerators do nothing on iOS, macOS and Android | R5, R6: 2.1.1, APG Menu and Menubar | borderline |
