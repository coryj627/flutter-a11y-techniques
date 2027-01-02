# V04 probe: what becomes of a picture while colours are inverted

Flutter 3.47.5. Run on 2027-01-02: the Android emulator (Android 17, API 37,
`sdk_gphone16k_arm64`) under the device lock, Playwright's headless Chromium
and WebKit, and `flutter test`. Nothing was run on iOS.

![Five crops of the emulator's display, described below.](display.png)

The emulator's own screenshot of its display, a third of its size. From the
left: the photo with colour inversion off; then, with it on, `good-photo`,
`bad-background`, `good-one-colour` and `bad-one-colour`. `good-photo` has its
light and dark and not its hues. `bad-background` is a negative. The last icon
is there only as an outline.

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
time though each pixel has four, and stops at three quarters of them: 98.8% of
the sampled threes in the first three quarters are the plain screenshot's
through the matrix, and 99.6% of the last quarter's are unchanged. So one pixel
in three, above line 1818, is right. The script reads only those. A first run
read others as well, and took the unchanged quarter for a slow redraw.

## Files

- `probe.dart.txt`: the probe app (built as `lib/probe.dart`, never
  committed): one picture of eight stripes, drawn in each of the ways below.
- `probe_android.py.txt`, output `android.txt`: part 1 reads the probe app in
  three captures with the setting off, on and off again; part 2 reads V04's
  own examples. The setting was unset before and after.
- `edges.py.txt`, output `edges.txt`: the two good photos in `screencap` with
  the setting on, pixel by pixel against the same photo turned round (FL-964).
- `put_back.sh.txt`, output `put_back.txt`: `V04InvertedColoursTest` ended by
  force while it had the setting on. The setting was back within a second.
- `widget_probe_test.dart.txt`, output `widget.txt`: what the app draws for
  opaque, partly and wholly transparent pictures, on white and on black.
- `probe_v04.spec.js.txt`, `probe_v04.config.js.txt`, output `web.txt`: what the
  browser knows of `inverted-colors`, what the engine asks it, and what the
  probe app draws: plain, with colours forced, and on a page made to answer
  that it is inverted. It was run first, with a probe app that lacked four of
  the rows `probe.dart.txt` has now (`Image-half-filter`, `Dec-half-filter`,
  `Ink-decoration-flag`, `logo-ImageIcon-off`).

## What was found on Android

The stripes are red, green, blue, orange, skin, navy, dark grey and light
grey. "On the display" is the emulator's own screenshot, with the setting on.

| Drawn by | The app draws | On the display |
| --- | --- | --- |
| A plain box | as it is | light and dark swapped, hue kept: orange c87828 is b96919, skin e0ac8c is 6f3b1a |
| `Image`, `FadeInImage`, an `Image` in a `CircleAvatar`'s `child`, in a `ColorFiltered` | every channel turned round | light and dark as they were, hue turned half way round: orange is 4595e5, skin 8fc3e3, red 009898; greys right |
| `RawImage`, `DecorationImage`, `paintImage`, `Ink` with a `DecorationImage`, each given the setting | the same | the same |
| The same not given it, `Ink.image`, `CircleAvatar.backgroundImage`, `Image` told that the setting is off | as it is | as the box |
| `DecorationImage(invertColors: true)` | inverted, with the setting off too | a negative with the setting off |
| A plain box in a `ColorFiltered` with the documented inversion matrix | turned round | as `Image` |
| An `Image` in such a `ColorFiltered` | turned round twice: as it is | as the box |
| That `Image` told that the setting is off | turned round once | as `Image` |
| An `Image` told that it is off, in a `ColorFiltered` with Android's own matrix | Android's inversion | orange, skin and greys right, to 1 of 255; navy 1e2855 for 1e285a; red d53d3c, green 07da07, blue 2c2c66 |
| `Image` of a half transparent picture, or with `Image.opacity` | too dark and nearly opaque | too light: orange is e1e9ff, skin ffffff |
| The same picture through the documented matrix; an `Opacity` round an opaque `Image` | right | as `Image`, mixed with the page |
| A black drawing in an `Image`, an `Image` with `color:`, an `ImageIcon` | white on white | black on black |
| The same told that the setting is off | black on white | white on black |

V04's own examples, 256 points of each photo compared with the photo with the
setting off: `good-photo` and `good-background` differ by 0.015 in relative
luminance and by 41 of 255 in a channel, on average; `bad-background` by 0.252
and by 65. The solid part of the icon is 15.58:1 or more with the page in
`good-one-colour`, and 1.20:1 in `bad-one-colour`, whose edge has up to
5.86:1.
