import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';
// The photo S02 shows, a small PNG held in the code.
import '../s02_informative_images/example_image.dart' show sunrisePng;
// The one-colour picture V03 shows: black on a transparent ground.
import '../v03_dark_light_themes/upload_glyph.dart' show uploadPng;

// With inverted colours on, the system inverts everything the app draws, so
// a photo comes out as a negative unless the app has inverted it first.
// `MediaQuery.invertColorsOf` says whether the setting is on. What ends up on
// the display is the system's doing. On Android a photo that the app has
// inverted does not get its colours back, only its greys: the hues come out
// opposite (limitation FL-962).

// #region shared
/// What the app was told of the setting, one line of text, so that the
/// examples say whether there is anything to see.
class SettingLine extends StatelessWidget {
  const SettingLine({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    final on = MediaQuery.invertColorsOf(context);
    return TestId(
      'v04-$slug-setting',
      child: Text('Inverted colours: ${on ? 'on' : 'off'}'),
    );
  }
}

/// [picture], a line about it, and the setting.
class PictureWithText extends StatelessWidget {
  const PictureWithText({
    super.key,
    required this.slug,
    required this.picture,
    required this.text,
  });

  final String slug;
  final Widget picture;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        TestId('v04-$slug-picture', child: picture),
        Text(text),
        SettingLine(slug: slug),
      ],
    );
  }
}
// #endregion

// #region good-photo
/// A photo in an `Image`. `Image` reads the setting itself and draws the
/// photo inverted while it is on, so that the system's inversion does not
/// leave a negative. There is nothing to write.
class GoodPhoto extends StatelessWidget {
  const GoodPhoto({super.key});

  @override
  Widget build(BuildContext context) {
    return PictureWithText(
      slug: 'good-photo',
      picture: Image.memory(
        sunrisePng,
        width: 192,
        height: 128,
        fit: BoxFit.fill,
        semanticLabel: 'Sunrise over two hills',
      ),
      text: 'The view from the hut at six.',
    );
  }
}
// #endregion

// #region good-background
/// The photo as the background of a box. A `DecorationImage` does not read
/// the setting, so its `invertColors` is given it.
class GoodBackground extends StatelessWidget {
  const GoodBackground({super.key});

  @override
  Widget build(BuildContext context) {
    return PictureWithText(
      slug: 'good-background',
      picture: Semantics(
        image: true,
        label: 'Sunrise over two hills',
        child: Container(
          width: 192,
          height: 128,
          decoration: BoxDecoration(
            image: DecorationImage(
              image: MemoryImage(sunrisePng),
              fit: BoxFit.fill,
              invertColors: MediaQuery.invertColorsOf(context),
            ),
          ),
        ),
      ),
      text: 'The view from the hut at six.',
    );
  }
}
// #endregion

// #region good-one-colour
/// An icon from a picture file, black on a transparent ground. It is drawn
/// like text, in one colour on the page, so it has to be inverted with the
/// page. `ImageIcon` draws it with an `Image`, which would invert it once
/// more; a `MediaQuery` that says the setting is off stops that.
class GoodOneColour extends StatelessWidget {
  const GoodOneColour({super.key});

  @override
  Widget build(BuildContext context) {
    return PictureWithText(
      slug: 'good-one-colour',
      picture: MediaQuery(
        data: MediaQuery.of(context).copyWith(invertColors: false),
        child: ImageIcon(
          MemoryImage(uploadPng),
          size: 48,
          color: Theme.of(context).colorScheme.onSurface,
          semanticLabel: 'Uploaded',
        ),
      ),
      text: 'holiday.zip',
    );
  }
}
// #endregion

// #region bad-background
/// `good-background` without `invertColors`.
class BadBackground extends StatelessWidget {
  const BadBackground({super.key});

  @override
  Widget build(BuildContext context) {
    return PictureWithText(
      slug: 'bad-background',
      picture: Semantics(
        image: true,
        label: 'Sunrise over two hills',
        child: Container(
          width: 192,
          height: 128,
          decoration: BoxDecoration(
            image: DecorationImage(
              // Defect: invertColors is left false, so with inverted colours
              // on the system turns the photo's light and dark round.
              image: MemoryImage(sunrisePng),
              fit: BoxFit.fill,
            ),
          ),
        ),
      ),
      text: 'The view from the hut at six.',
    );
  }
}
// #endregion

// #region bad-one-colour
/// `good-one-colour` without its `MediaQuery`.
class BadOneColour extends StatelessWidget {
  const BadOneColour({super.key});

  @override
  Widget build(BuildContext context) {
    return PictureWithText(
      slug: 'bad-one-colour',
      // Defect: with inverted colours on, ImageIcon's Image inverts the dark
      // icon to a light one and leaves the light page, so that the icon is
      // drawn in nearly the page's own colour.
      picture: ImageIcon(
        MemoryImage(uploadPng),
        size: 48,
        color: Theme.of(context).colorScheme.onSurface,
        semanticLabel: 'Uploaded',
      ),
      text: 'holiday.zip',
    );
  }
}
// #endregion
