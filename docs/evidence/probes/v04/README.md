# V04 probe: what becomes of a picture while colours are inverted

Flutter 3.47.5. Run on 2027-01-02: the Android emulator (Android 17, API 37,
`sdk_gphone16k_arm64`) under the device lock, Playwright's headless Chromium
and WebKit, and `flutter test`. Nothing was run on iOS.

![Seven crops of the emulator's display, described below.](display.png)

The emulator's own screenshot of its display, a third of its size. From the
left: the photo with colour inversion off; then, with it on, `good-photo`,
`bad-background`, `good-one-colour` and `bad-one-colour`; then the same two icons
in the dark theme, which the inversion makes light. `good-photo` has the
opposite hues. `bad-background` is a negative. `bad-one-colour` is an outline in
the light theme, and in the dark theme hardly to be seen.

## Which capture has the inversion in it

The control is a row of plain boxes, drawn as boxes, and the white page.
Flutter inverts neither, so where they are changed the system did it
(`android.txt`, "boxes" and "page").

| Capture | With colour inversion on |
| --- | --- |
| `adb exec-out screencap` | not in it: white page, boxes as drawn |
| `screenrecord`, a raw frame | not in it |
| `UiAutomation.takeScreenshot` (`V04InvertedColoursTest`, the page's colour) | not in it |
| The emulator's own screenshot, taken on the host: `adb emu screenrecord screenshot <folder>` | in it: black page, red ff0000 is ff6666, orange c87828 is b96919, grey 333333 is cccccb |

With the setting off all of them agree.

What the last one is: Android does not draw the inversion. It hands the
display a colour matrix (`dumpsys SurfaceFlinger`, `colorTransformMatrix`, in
`android.txt`; AOSP's `MATRIX_INVERT_COLOR`), and the emulator, which is the
display here, works it in. So the capture shows what Android asked its display
to show. It is not a picture of a real screen, and no phone was looked at.

The emulator has a fault there. It takes the bytes of its picture three at a
time though each pixel has four, and stops at three quarters of them: 99.0% of
the sampled threes in the first three quarters are the plain screenshot's
through the matrix, and all of the last quarter's are unchanged. So one pixel
in three, above line 1818, is right. The script reads only those. A first run
read others as well, and took the unchanged quarter for a slow redraw.

## Files

- `probe.dart.txt`: the probe app (built as `lib/probe.dart`, never
  committed): one picture of eight stripes, drawn in each of the ways below.
- `probe_android.py.txt`, output `android.txt`: part 1 reads the probe app in
  three captures with the setting off, on and off again; part 2 reads V04's
  own examples, the icons in the dark theme too. The settings were as before
  afterwards.
- `edges.py.txt`, output `edges.txt`: the two good photos in `screencap` with
  the setting on, pixel by pixel against the same photo turned round (FL-964).
- `put_back.sh.txt`, output `put_back.txt`: whether `V04InvertedColoursTest`
  puts the setting back. Two tests in one run, each with a marker and a watcher
  of its own, and none left after; with the setting at 0 before and not unset;
  a test ended by force with the setting on and the next one started at once,
  which waits for the first one's watcher; and ended by force with the app
  uninstalled at once. Then what is left when the watcher is gone too, which
  the next test takes over: after a restart (not a real one: the watcher and
  the app were ended, and the marker and the setting left), after a watcher
  that used up its tries (not run for its sixty tries: the marker was written
  by the script), two markers, an empty one, and night mode's, before a test
  that uses night mode and before one that does not: every test puts both
  settings back first. The setting was as before each time. Until that next
  test nothing puts it back. A marker
  with a value the setting cannot have fails the test, which changes nothing.
  And a watcher that is alive and slow, made by the script: the test waits for
  it, twelve seconds, and leaves its marker alone.
- `widget_probe_test.dart.txt`, output `widget.txt`: what the app draws for
  opaque, partly and wholly transparent pictures, on white and on black.
- `widget_probe_2_test.dart.txt`, output `widget2.txt`: the whole edge of
  `bad-one-colour`'s icon in both themes at four densities, and see-through
  pictures that fade, each way to draw them.
- `probe_v04.spec.js.txt`, `probe_v04.config.js.txt`, output `web.txt`: what the
  browser knows of `inverted-colors`, what the engine asks it, and what the
  probe app draws: plain, with colours forced, and on a page made to answer
  that it is inverted. It was run first, with a probe app that lacked seven of
  the rows `probe.dart.txt` has now (`Image-half-filter`, `Dec-half-filter`,
  `Opacity-half`, `Opacity-half-filter`, `half-opacity-filter`,
  `Ink-decoration-flag`, `logo-ImageIcon-off`). Its two init scripts on one page
  wrap each other, so that the page answers the same in either order.

## What was found on Android

The stripes are red, green, blue, orange, skin, navy, dark grey and light
grey. "On the display" is the emulator's own screenshot, with the setting on.

| Drawn by | The app draws | On the display |
| --- | --- | --- |
| A plain box | as it is | hue kept, and light and dark swapped but for strong colours: orange c87828 is b96919, skin e0ac8c is 6f3b1a, green 00ff00 is 00d200 |
| `Image`, `FadeInImage`, an `Image` in a `CircleAvatar`'s `child`, in a `ColorFiltered` | every channel turned round | hue turned half way round: orange is 4595e5, skin 8fc3e3, red 009898; the two greys right to 1 of 255; how light a colour is, see below |
| `RawImage`, `DecorationImage`, `paintImage`, `Ink` with a `DecorationImage`, each given the setting | the same | the same |
| The same not given it, `Ink.image`, `CircleAvatar.backgroundImage`, `Image` told that the setting is off | as it is | as the box |
| `DecorationImage(invertColors: true)` | inverted, with the setting off too | a negative with the setting off |
| A plain box in a `ColorFiltered` with the documented inversion matrix | turned round | as `Image` |
| An `Image` in such a `ColorFiltered` | turned round twice: as it is | as the box |
| That `Image` told that the setting is off | turned round once | as `Image` |
| An `Image` told that it is off, in a `ColorFiltered` with Android's own matrix | Android's inversion | orange, skin and greys right, to 1 of 255; navy 1e2855 for 1e285a; red d53d3c, green 07da07, blue 2c2c66 |
| `Image` of a half transparent picture, or with `Image.opacity` | too dark and nearly opaque | too light: orange is e1e9ff, skin ffffff |
| The same picture through the documented matrix; an `Opacity` round an opaque `Image` | right | as `Image`, mixed with the page |
| The half transparent picture in an `Opacity` | too dark: orange 7f83ab on white, for cde1f5 | wrong |
| The same through the documented matrix, in an `Opacity` or with `Image.opacity` | right | as `Image`, mixed with the page |
| A black drawing in an `Image`, an `Image` with `color:`, an `ImageIcon` | white on white | black on black |
| The same told that the setting is off | black on white | white on black |

Relative luminance of each stripe, as it is and as an `Image` of it is shown:

| | red | green | blue | orange | skin | navy | dark grey | light grey |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| As it is | 0.2126 | 0.7152 | 0.0722 | 0.2587 | 0.4725 | 0.0253 | 0.0331 | 0.7231 |
| Shown | 0.2472 | 0.3028 | 0.0393 | 0.2842 | 0.5042 | 0.0269 | 0.0328 | 0.7225 |

So a photo of muted colours can keep its light and dark, and a strong colour
can lose more than half of its luminance.

V04's own examples, 256 points of each photo compared with the photo with the
setting off: `good-photo` and `good-background` differ by 0.015 in relative
luminance and by 41 of 255 in a channel, on average; `bad-background` by 0.252
and by 65. That is this one photo, which has no strong colour but the sun's.

The icon, contrast with the page beside it, with the setting on:

| | Where it is solid, app | Highest of any pixel, app | Where it is solid, display | Highest of any pixel, display |
| --- | --- | --- | --- | --- |
| `good-one-colour`, light theme | 14.86:1 or more | 16.30:1 | 14.72:1 or more | 15.88:1 |
| `good-one-colour`, dark theme | 13.30:1 or more | 14.35:1 | 13.17:1 or more | 14.44:1 |
| `bad-one-colour`, light theme | 1.21 to 1.40:1 | 6.13:1 | 1.20 to 1.44:1 | 7.78:1 |
| `bad-one-colour`, dark theme | 1.04 to 1.10:1 | 1.13:1 | 1.06 to 1.08:1 | 1.19:1 |

The high figures of `bad-one-colour` in the light theme are a line along its
edge, two pixels wide: in what the app draws it has 3.86:1 or more all the way
round, on the display 3:1 or more at 91% of its points. `widget2.txt` has the
same line at densities of 2 and more, and none at a density of 1.
