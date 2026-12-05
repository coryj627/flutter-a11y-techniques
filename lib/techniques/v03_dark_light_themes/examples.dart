import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';
import 'upload_glyph.dart';

// The app follows the system's appearance through `MaterialApp`: its
// `theme` and `darkTheme` (`ThemeData(colorSchemeSeed: Colors.indigo)`,
// light and dark, in lib/app/app.dart), with `themeMode` at its default,
// `ThemeMode.system`, so the platform's brightness
// (`MediaQuery.platformBrightnessOf`) chooses between them, and a change
// while the app runs rebuilds it with the other. A widget follows when its
// colours come from that theme: Material's widgets and text from the
// `ColorScheme`, Cupertino's from `CupertinoColors`, resolved for the
// brightness the `CupertinoTheme` gives. The bad examples each break that
// one way: a colour fixed in the code, a Cupertino colour that is not
// resolved, a picture drawn for one page colour, a section theme with a
// fixed brightness, and that section with a Cupertino widget in it. What
// each platform drew, light and dark and on a change while the app ran, was
// measured from the rendered pixels (docs/specs/V03-dark-light-themes.md).

// #region shared
/// A section of the screen with a theme of its own, on that theme's page
/// colour: a `Material`, whose colour is its theme's `canvasColor`.
class Section extends StatelessWidget {
  const Section({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Material(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    );
  }
}

/// The two lines of `good-material` and `bad-hard-coded`: a status, and
/// under it the time of the last backup in the scheme's
/// `onSurfaceVariant`. [statusStyle] is the status line's style; null keeps
/// the theme's.
class BackupStatus extends StatelessWidget {
  const BackupStatus({super.key, required this.slug, this.statusStyle});

  final String slug;
  final TextStyle? statusStyle;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TestId(
          'v03-$slug-status',
          child: Text('Your files are backed up.', style: statusStyle),
        ),
        const SizedBox(height: 4),
        TestId(
          'v03-$slug-time',
          child: Text(
            'Last backup: today',
            style: theme.textTheme.bodyMedium?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ),
      ],
    );
  }
}

/// A file with a picture that says it was uploaded. [picture] is the
/// picture.
class UploadedFile extends StatelessWidget {
  const UploadedFile({super.key, required this.slug, required this.picture});

  final String slug;
  final Widget picture;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        TestId('v03-$slug-picture', child: picture),
        const SizedBox(width: 12),
        Expanded(
          child: TestId('v03-$slug-file', child: const Text('report.pdf')),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// Two lines of text at the theme's colours: the first in the text theme's
/// default, `onSurface`, the second in `onSurfaceVariant`. Both come from
/// the app's theme, so both change with it.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return const BackupStatus(slug: 'good-material');
  }
}
// #endregion

// #region good-cupertino
/// A `CupertinoListTile`, which resolves its own colours, and a line of
/// text in `CupertinoColors.label` resolved for the brightness with
/// `resolveFrom`: black in light mode, white in dark. Under the app's
/// `MaterialApp` the brightness is the Material theme's.
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const TestId(
          'v03-good-cupertino-tile',
          child: CupertinoListTile(title: Text('Wi-Fi')),
        ),
        TestId(
          'v03-good-cupertino-line',
          child: Text(
            'Connected to Home.',
            style: TextStyle(color: CupertinoColors.label.resolveFrom(context)),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-tinted-image
/// The upload picture drawn in the theme's text colour: `Image`'s `color`
/// with `colorBlendMode: BlendMode.srcIn` keeps the picture's shape and
/// paints it in `onSurface`, dark in light mode and light in dark.
class GoodTintedImage extends StatelessWidget {
  const GoodTintedImage({super.key});

  @override
  Widget build(BuildContext context) {
    return UploadedFile(
      slug: 'good-tinted-image',
      picture: Image.memory(
        uploadPng,
        width: 24,
        height: 24,
        semanticLabel: 'Uploaded',
        color: Theme.of(context).colorScheme.onSurface,
        colorBlendMode: BlendMode.srcIn,
      ),
    );
  }
}
// #endregion

// #region good-section-theme
/// A section with a colour scheme of its own, from another seed, whose
/// brightness is the app theme's (`Theme.brightnessOf`), so it is light in
/// light mode and dark in dark, and the Cupertino tile in it is drawn for
/// the same brightness.
class GoodSectionTheme extends StatelessWidget {
  const GoodSectionTheme({super.key});

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: ThemeData(
        colorSchemeSeed: Colors.teal,
        brightness: Theme.brightnessOf(context),
      ),
      child: const Section(
        children: [
          TestId('v03-good-section-theme-text', child: Text('Teal section')),
          TestId(
            'v03-good-section-theme-tile',
            child: CupertinoListTile(title: Text('Wi-Fi')),
          ),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-hard-coded
/// `good-material`'s two lines, with the first in a colour fixed in the
/// code.
class BadHardCoded extends StatelessWidget {
  const BadHardCoded({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: Colors.black87 is chosen for a light page. In dark mode the
    // page is dark and the line stays black, under 4.5:1.
    return const BackupStatus(
      slug: 'bad-hard-coded',
      statusStyle: TextStyle(color: Colors.black87),
    );
  }
}
// #endregion

// #region bad-unresolved
/// `good-cupertino` with the line's `CupertinoColors.label` given to a
/// `TextStyle` as it is, not resolved.
class BadUnresolved extends StatelessWidget {
  const BadUnresolved({super.key});

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TestId(
          'v03-bad-unresolved-tile',
          child: CupertinoListTile(title: Text('Wi-Fi')),
        ),
        TestId(
          'v03-bad-unresolved-line',
          // Defect: a `Text` does not resolve a CupertinoDynamicColor, so
          // the label's light colour, black, is drawn in dark mode too.
          child: Text(
            'Connected to Home.',
            style: TextStyle(color: CupertinoColors.label),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-image
/// The upload picture as it was drawn, black on a transparent ground.
class BadImage extends StatelessWidget {
  const BadImage({super.key});

  @override
  Widget build(BuildContext context) {
    return UploadedFile(
      slug: 'bad-image',
      // Defect: the black picture is drawn for a light page; on the dark
      // page it is under 3:1.
      picture: Image.memory(
        uploadPng,
        width: 24,
        height: 24,
        semanticLabel: 'Uploaded',
      ),
    );
  }
}
// #endregion

// #region bad-forced-light
/// `good-section-theme`'s section with its theme built with no brightness,
/// which is light. This is not a shown failure of a success criterion
/// (its text keeps its contrast); it is shown because the section ignores
/// the user's appearance.
class BadForcedLight extends StatelessWidget {
  const BadForcedLight({super.key});

  @override
  Widget build(BuildContext context) {
    return Theme(
      // Defect: ThemeData's brightness defaults to light, so the section
      // stays light when the system and the rest of the app are dark.
      data: ThemeData(colorSchemeSeed: Colors.teal),
      child: const Section(
        children: [
          TestId('v03-bad-forced-light-text', child: Text('Teal section')),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-half-theme
/// `bad-forced-light`'s section with `good-section-theme`'s Cupertino tile
/// in it.
class BadHalfTheme extends StatelessWidget {
  const BadHalfTheme({super.key});

  @override
  Widget build(BuildContext context) {
    return Theme(
      data: ThemeData(colorSchemeSeed: Colors.teal),
      child: const Section(
        children: [
          TestId('v03-bad-half-theme-text', child: Text('Teal section')),
          TestId(
            'v03-bad-half-theme-tile',
            // Defect: the section's Theme gives its Cupertino widgets the
            // Cupertino theme above it, not one of its own brightness
            // (FL-530). In dark mode the tile is drawn for dark mode, its
            // title white, on the section that stayed light.
            child: CupertinoListTile(title: Text('Wi-Fi')),
          ),
        ],
      ),
    );
  }
}
// #endregion
