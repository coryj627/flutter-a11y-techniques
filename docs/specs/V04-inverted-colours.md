# Spec: V04 Inverted colours

Status: Draft 1 (2027-01-02), written with the build. Wave 9. Flutter pin:
3.47.5. Nothing has been run on iOS, and no VoiceOver has been recorded
(section 8).

A system that inverts the colours of its screen turns a photo into a
negative. This technique is about what an app does with its pictures while
that setting is on. That an app can read the setting at all is
[V12](V12-accessibility-settings.md); dark themes are
[V03](V03-dark-light-themes.md).

## 1. Rule

While the system inverts colours, a photo looks as it does when the setting is
off. Everything that belongs to the page, one-colour icons among it, is
inverted with the page.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Applies, not verified | Limitation |

- **Android.** The photo's colours are not its own (R1). Flutter inverts it
  channel by channel, and Android's inversion keeps hues, so its greys come back
  and its colours have the opposite hue
  ([FL-962](../flutter-limitations.md#fl-962)). Seen on the emulator's display
  (section 7.1).
- **iOS.** Measured: Smart Invert sets `MediaQuery.invertColors` while the app
  runs (V12's probe). Read in the source: what `Image` and `DecorationImage`
  then draw is the same framework code as on Android. Not known: what the
  display shows, so the status is open until section 8 is done. If iOS's
  inversion keeps hues as Android's does, iOS is a limitation for the same
  reason.
- **Web.** The app is never told (R1 and R3 cannot be met). The engine does not
  read `inverted-colors` ([FL-501](../flutter-limitations.md#fl-501)).

Proposed by the build; the owner confirms the two limitations.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.4.11 Non-text Contrast](https://www.w3.org/TR/WCAG22/#non-text-contrast) | Two examples have an icon that is the only thing to show that a file was uploaded |

No criterion asks an app to follow this setting: the iOS reference's page says
"N/A". 1.4.11 is here for what the app itself draws while the setting is on.

- **1.4.11.** 3:1 for the parts of a graphic that are needed to understand the
  content ([Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)).
  The icon is one, as V03 found: "holiday.zip" does not say that the file was
  uploaded, and the name "Uploaded" is not on the screen. The criterion has no
  exception for a setting of the system, and a failure is claimed for the
  state it is measured in, as V03 does for the dark theme. Here the app
  turns the icon round and leaves its own page as it is.
  - Dark theme: a failure. No pixel of the icon has more than 1.13:1 with the
    page in what the app draws, in the widget tests and on Android, or 1.19:1 on
    the emulator's display.
  - Light theme: not claimed. The icon is 1.21:1 in its own colour. What is
    left is a dark line along its edge, two pixels wide on the emulator and
    unbroken: 3.86:1 or more all the way round in what the app draws. Two
    passages of the Understanding page point in different directions. An
    outline is enough if the graphic can be understood from it alone. And a
    graphic is to be judged by the colours it is given and not by what
    anti-aliasing makes of them: this line is nothing but the anti-aliased edge,
    drawn wrong ([FL-963](../flutter-limitations.md#fl-963)), and it is not there
    at a density of 1. The project does not decide between them.
- **The photo.** No criterion was found that `bad-background` fails. A photo's
  parts are not held to 3:1 here: what is needed to understand it is not
  measured.
- **1.4.1 Use of Color**, which the coverage inventory had, was wrong:
  [Understanding 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
  is about colour as the only way something is said, and does not name a system
  that changes the colours.

## 4. Source requirements

Read on 2027-01-01.

| # | Requirement | Source |
| --- | --- | --- |
| R1 | A photo or other picture in full colour is kept out of the inversion | [iOS: Smart Invert](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SmartInvert.md) ("Use `.accessibilityIgnoresInvertColors()` on images or other views that should not be inverted"), [Apple: accessibilityIgnoresInvertColors](https://developer.apple.com/documentation/uikit/uiview/accessibilityignoresinvertcolors), [Media Queries 5, `inverted-colors`](https://www.w3.org/TR/mediaqueries-5/#inverted), whose example inverts images and video once more |
| R2 | Everything else is left to the inversion: "other views that should not be inverted" are named one by one, and the rest of the page is inverted | The same iOS pages. That a one-colour icon is part of the page is this project's reading: none of the sources names icons |
| R3 | The app follows the setting while it runs | V12's rule for every setting |

What the other sources say:

- Android's
  [help page](https://support.google.com/accessibility/android/answer/11183305)
  says that colour inversion applies to everything on the screen, media
  included. No Android document was found that asks an app to keep a picture
  out of it, and neither Android reference repository has a page on it. R1
  is held to on Android because Flutter's own documentation promises it there
  too: `MediaQueryData.invertColors` is for images that should "display with
  natural colors".
- Media Queries 5 says that `inverted-colors: inverted` does not match where
  the browser or the system leaves images out by itself. [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/inverted-colors)
  has it in Safari, not in Chrome or Edge, and in Firefox behind a preference.
- iOS has [two ways to invert](https://support.apple.com/111773). Smart Invert
  leaves images and media out, Classic Invert leaves nothing out. Flutter is
  given one flag for both (`UIAccessibility.isInvertColorsEnabled`, read in
  the engine's `AccessibilityFeatures.swift`).

Flutter references for the mechanisms used:

- [`MediaQueryData.invertColors`](https://api.flutter.dev/flutter/widgets/MediaQueryData/invertColors.html)
- [`Image`](https://api.flutter.dev/flutter/widgets/Image-class.html), [`ImageIcon`](https://api.flutter.dev/flutter/widgets/ImageIcon-class.html)
- [`DecorationImage.invertColors`](https://api.flutter.dev/flutter/painting/DecorationImage/invertColors.html)
- [`Paint.invertColors`](https://api.flutter.dev/flutter/dart-ui/Paint/invertColors.html), [`ColorFilter.matrix`](https://api.flutter.dev/flutter/dart-ui/ColorFilter/ColorFilter.matrix.html)

Radix comparison bar: none; the native bar is an `Image` with
`.accessibilityIgnoresInvertColors()`.

## 5. Examples

Each example says on its last line whether the app was told that colours are
inverted, so that someone who opens it knows whether there is anything to see.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-photo` | Widgets layer | A photo needs nothing when it is in an `Image` | `Image` reads the setting itself | R1, R3 |
| `good-background` | Widgets layer | A photo as a background has to be told | `DecorationImage(invertColors: MediaQuery.invertColorsOf(context))` | R1, R3 |
| `good-one-colour` | Widgets layer | An icon from a picture file has to be kept from what `Image` does | `ImageIcon` under `MediaQuery(data: MediaQuery.of(context).copyWith(invertColors: false))` | R2, R3 |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-background` | The photo is a negative: its light and dark are swapped | R1 | none |
| `bad-one-colour` | The icon is drawn in nearly the page's own colour | R2 | 1.4.11, Android, inverted colours, dark theme. In the light theme the icon is 1.21:1 with a thin dark line round it, and no failure is claimed (section 3) |

By the owner's rule of 2026-11-23 a platform with a limitation has no good
example. On Android the two photos called good have R3 and not R1; the
icon has all it should. On the web none of the examples does anything, and the
good and the bad look the same.

There is no Material or Cupertino example: a picture is drawn by the widgets
layer under both. The Material widgets that draw one (`Ink.image`,
`CircleAvatar`, `Switch`) cannot follow the setting
([FL-961](../flutter-limitations.md#fl-961)).

The photo is S02's and the icon V03's, both small PNGs in the code. The photo
has no transparent pixel, which a test holds, so
[FL-963](../flutter-limitations.md#fl-963) does not touch the two good photos.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | In light and dark: each good photo is drawn with every channel turned round while the setting is on, and as before when it is off again; `bad-background` the same throughout; the solid part of the icon drawn the same throughout in `good-one-colour`, and under 1.5:1 with the page in `bad-one-colour` while it is on; in the dark theme that is every pixel of it, and in the light theme some have over 3:1. What each example says. Every other way to draw a picture that a limitation entry names, with the setting off and on |
| L3 Android | The same pixels with the device's own setting turned on and off while the example is open, and once with it on at the start; the tree, the same with it on and off. `bad-one-colour` and `good-one-colour` in the dark theme too. The page's colour in each screenshot shows that the system's inversion is not in it. The device's settings are read first and put back, each test by itself, and the put-back was tried with a test ended by force, and with its watcher gone too, as after a restart: then the next test of this class, whichever it is, puts the setting back, and nothing does before it ([put_back.txt](../evidence/probes/v04/put_back.txt)) |
| L3 web | On a page that answers that its colours are inverted: the engine never asks, the line says off, and every example is drawn as in any other page. The tree |
| L3 iOS | Written, not run: the tree, and the pixels with Smart Invert turned on and off in the Settings app |
| L4 | The picture and the last line of each example, colours not inverted. TalkBack: run. VoiceOver on iOS and the web: written, not run |

What no test here asserts is what the display shows. No capture was found that
a test on the device can take and that has it. It was measured by a probe on
the host (section 7.1).

The defects are of what is seen. No screen reader says anything of them, and
the bad examples are read as the good ones are.

## 7. What the build found (Flutter 3.47.5)

The probe, its output and a picture are in
[evidence/probes/v04](../evidence/probes/v04/README.md).

### 7.1 Which capture has the system's inversion in it

On Android one does: the emulator's own screenshot, taken on the host. The
control was a row of plain boxes and the white page, which Flutter does not
invert: there they are inverted (red ff0000 is ff6666, the page is black), and
in `screencap`, in a raw frame of `screenrecord` and in
`UiAutomation.takeScreenshot` they are not. It shows what Android asked its
display to show: the colour matrix that Android hands the display, worked in by
the emulator. It is not a picture of a real screen. The emulator gets one pixel
in three right, in the upper three quarters; the probe reads those.

### 7.2 What each platform did

| | Android | Web | iOS |
| --- | --- | --- | --- |
| The app is told | yes, while it runs and at the start | never, in Chromium and WebKit | yes, while it runs (V12) |
| `good-photo`, `good-background` | the app draws them with every channel turned round; on the display their hues are opposite; their luminance is 0.015 off on average, which holds for this photo and not for strong colours (FL-962) | drawn as always | not run |
| `bad-background` | drawn as always; on the display a negative (luminance 0.252 off on average) | drawn as always | not run |
| `good-one-colour` | on the display 14.72:1 or more with the page, 13.17:1 or more in the dark theme | drawn as always | not run |
| `bad-one-colour` | on the display 1.20 to 1.44:1 where it is solid, with a thin line round it that has 3:1 or more at 91% of its points; in the dark theme no pixel has more than 1.19:1 | drawn as always | not run |

### 7.3 What was wrong before

- The coverage inventory said that the flag is documented as iOS only and that
  an image cannot be kept out. Android sets the flag, and `Image` inverts its
  picture by itself ([FL-025](../flutter-limitations.md#fl-025), corrected).
- The forecast was that Android applies if it is told. It is told, and the
  photo still comes out in wrong colours
  ([FL-962](../flutter-limitations.md#fl-962)).
- `bad-one-colour` was planned as an icon that cannot be seen. In the light
  theme a thin line is left, because its half transparent edge is drawn wrong
  ([FL-963](../flutter-limitations.md#fl-963)).

### 7.4 Limitations

[FL-960](../flutter-limitations.md#fl-960) (one-colour pictures),
[FL-961](../flutter-limitations.md#fl-961) (widgets that cannot follow),
[FL-962](../flutter-limitations.md#fl-962) (hues on Android),
[FL-963](../flutter-limitations.md#fl-963) (half transparent pixels),
[FL-964](../flutter-limitations.md#fl-964) (edges not smoothed). FL-025 and
[FL-501](../flutter-limitations.md#fl-501) were extended.

V03's `good-tinted-image` has FL-960's defect while colours are inverted. V03
does not claim anything about inversion, and it was left as it is.

## 8. Not done yet

- **iOS.** `V04InvertedColoursUITests` has not been compiled or run. It has to
  settle whether a simulator's screenshot has Smart Invert in it, and then
  whether the photo's own colours come back. Classic Invert, which leaves
  nothing out and sets the same flag, was not on the Settings page V12
  recorded. Open question: whether Flutter's inversion is right under each of
  the two.
- **VoiceOver** on iOS and on the web: the walks are written and were not run.
  Their expected words are guesses from other techniques' recordings.
- A real phone.
