# Web probe: which keys a primary scroll view takes from a control

Run on 2026-12-25 on a Mac, Flutter 3.47.5, release web builds, Playwright's
Chromium and WebKit, headless, 320 by 520. No screen reader was run.

A page whose scroll view is the route's primary one gets the scroll keys
when focus is in no scroll view. The probe asks what that does to a control
that the browser can focus and Flutter does not have focus on.

## How it was measured

`probe.mjs.txt` opens an example, puts the browser's focus on one element,
presses one key, and reads the element's value (or how far it has scrolled),
how far the page has moved, and whether the key event reached the element.
Each key has a fresh page.

- **Range**: the slider's `<input type="range">`, focused by script, as a
  screen reader's cursor focuses it. `adjust` is no key: the input's value is
  changed and a `change` event sent, as F10's web test does it.
- **Scroller**: the element of a scroll view inside the page, reached with
  Tab.

The app was built three ways, from the branch of I07 (`b41ac3dc`, for its
two `CupertinoSlider` examples), which differ in `lib/app` only:

| File | `primary` on the page's scroll view |
| --- | --- |
| `unset.txt` | null everywhere: Flutter's default, as on `main` before the fix |
| `everywhere.txt` | true on every screen, the example screen included (`47151e7f`) |
| `own_pages.txt` | true on the app's own screens, null on the example screen: the version kept |
| `unset_android_user_agent.txt` | the first build, Chromium only, with a Pixel 7's user agent and an Android `navigator.platform`. Flutter then takes the platform for Android, where the page is primary by default. This is not a phone |

## What was found

| Focus on | Arrow keys, `unset` | Arrow keys, `everywhere` |
| --- | --- | --- |
| F10 `good-material`, I07 `good-material` (Material `Slider`: the control) | a step, by Flutter | the same |
| F10 `bad-no-keyboard` (a custom slider with no focus) | a step, by the browser | no step |
| F11 `good-material` (a `RangeSlider`'s start thumb) | a step, by the browser | no step |
| F13 `good-picker` (`CupertinoPicker`) | a step, by the browser | no step |
| F16 `bad-cupertino-wheel` (`CupertinoDatePicker`, its first wheel) | a step, by the browser | no step |
| I07 `good-cupertino`, `bad-next-value` (`CupertinoSlider`) | a step, by the browser | no step |
| V06 `good-scrolling-table`, `bad-scroll-row`, Chromium | Right scrolls it 40 | nothing |
| S08 `bad-lazy-list`, Chromium | Down scrolls it 40, Page Down and Space 175 | nothing |

- The rows for sliders and pickers are the same in Chromium and WebKit. In
  WebKit Tab never stopped on the three scrollers.
- In F13 Left and Down change nothing on any build: Card is the first value.
- Home, End and `adjust` did the same on every build.
- `own_pages.txt` is the same as `unset.txt`.
- With the Android user agent, the arrow keys were lost with nothing set.

The cause in the source, and what follows from it, is in
[FL-890](../../../flutter-limitations.md#fl-890).
