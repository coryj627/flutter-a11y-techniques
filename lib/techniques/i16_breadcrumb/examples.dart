import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// Flutter has no breadcrumb widget (docs/flutter-limitations.md, FL-840).
// The trail here is put together from Flutter's own parts, used through their
// documented parameters: the crumbs are its text buttons, and the navigation
// landmark, its name and the list are documented roles and a label on
// containers. What these do not give is in docs/flutter-limitations.md and is
// not built here: the crumbs are buttons, not links (FL-221; C03 shows what a
// link needs), and off the web nothing says that the trail is a landmark
// (FL-019).

// #region shared
/// One page of the shop: its name, which is also its title and its crumb.
typedef ShopPage = ({String name, String text});

/// The way down to one page of the shop. Each page is inside the one before
/// it.
const List<ShopPage> shop = [
  (name: 'Home', text: 'Everything for a small garden.'),
  (name: 'Garden', text: 'Tools, pots and seeds.'),
  (name: 'Watering cans', text: 'Three cans are in stock.'),
];

/// Builds the breadcrumb trail of a page: `parents` are the names of the
/// pages above it, from the top down, and `current` is its own name.
typedef TrailBuilder = Widget Function(
  BuildContext context,
  List<String> parents,
  String current,
);

/// The example: a button, `i16-<slug>-open`, that opens the shop at its
/// deepest page, with the pages above it under it in the route history, as a
/// link to that page would.
class OpenShop extends StatelessWidget {
  const OpenShop({super.key, required this.slug, required this.trail});

  final String slug;
  final TrailBuilder trail;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: TestId(
        'i16-$slug-open',
        child: FilledButton(
          onPressed: () {
            final navigator = Navigator.of(context);
            for (final (depth, page) in shop.indexed) {
              navigator.push(
                MaterialPageRoute<void>(
                  settings: RouteSettings(arguments: page),
                  builder: (_) => ShopScreen(depth: depth, trail: trail),
                ),
              );
            }
          },
          child: const Text('Open the shop'),
        ),
      ),
    );
  }
}

/// Goes to the page called [name], which is the current page or one above
/// it. It goes back to the page that is already in the history. Pushing the
/// page again would leave a second copy of it for Back to go through.
void goToPage(BuildContext context, String name) {
  Navigator.of(context).popUntil(
    (route) => switch (route.settings.arguments) {
      final ShopPage page => page.name == name,
      _ => false,
    },
  );
}

/// One page of the shop: its title, its trail and a line of text. The top
/// page has nothing above it, and no trail.
class ShopScreen extends StatelessWidget {
  const ShopScreen({super.key, required this.depth, required this.trail});

  final int depth;
  final TrailBuilder trail;

  @override
  Widget build(BuildContext context) {
    final page = shop[depth];
    return Scaffold(
      appBar: AppBar(title: Semantics(headingLevel: 1, child: Text(page.name))),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            if (depth > 0)
              trail(context, [
                for (final parent in shop.take(depth)) parent.name,
              ], page.name),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(page.text),
            ),
          ],
        ),
      ),
    );
  }
}

/// The trail's landmark and its name. On the web a screen reader can list it
/// and jump to it. Android and iOS have no landmarks: there the name is a
/// stop of its own before the first crumb (docs/flutter-limitations.md,
/// FL-019 and FL-320).
Widget trailLandmark(Widget trail) => Semantics(
  container: true,
  explicitChildNodes: true,
  role: SemanticsRole.navigation,
  label: 'Breadcrumb',
  child: trail,
);

/// The crumbs as a list, in order, which goes on to a second line where one
/// is too short. `explicitChildNodes` keeps what is in an item a node of its
/// own: merged into its item, a button would be no button on the web (S08).
Widget trailList(List<Widget> crumbs) => Semantics(
  role: SemanticsRole.list,
  child: Wrap(
    crossAxisAlignment: WrapCrossAlignment.center,
    children: [
      for (final crumb in crumbs)
        Semantics(
          role: SemanticsRole.listItem,
          explicitChildNodes: true,
          child: crumb,
        ),
    ],
  ),
);

/// A crumb and the separator after it: an icon with no `semanticLabel`, so
/// that a screen reader does not read it.
Widget crumbBefore(IconData separator, Widget crumb) => Row(
  mainAxisSize: MainAxisSize.min,
  children: [
    Flexible(child: crumb),
    Icon(separator, size: 20),
  ],
);

/// The current page, last in the trail: text, not a control, since there is
/// nowhere to go.
Widget currentPage(String name) => Padding(
  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
  child: Text(name, style: const TextStyle(fontWeight: FontWeight.bold)),
);

/// A Material crumb: a `TextButton` that goes to the page it names. Its
/// `style` draws a 2 pixel outline in the text colour while it has keyboard
/// focus, as in C18: its own focus tint is under 3:1
/// (docs/flutter-limitations.md, FL-430).
class MaterialCrumb extends StatelessWidget {
  const MaterialCrumb({
    super.key,
    required this.slug,
    required this.name,
    this.style,
  });

  final String slug;
  final String name;

  /// Merged into the crumb's own style.
  final ButtonStyle? style;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final outline = ButtonStyle(
      side: WidgetStateProperty.resolveWith(
        (states) => states.contains(WidgetState.focused)
            ? BorderSide(color: colors.onSurface, width: 2)
            : null,
      ),
    );
    return TestId(
      'i16-$slug-${name.toLowerCase().replaceAll(' ', '-')}',
      child: TextButton(
        style: outline.merge(style),
        onPressed: () => goToPage(context, name),
        child: Text(name),
      ),
    );
  }
}
// #endregion

// #region good-material
/// A trail of Material's `TextButton`s, in a list, in a navigation landmark
/// named "Breadcrumb". The current page comes last and is plain text.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  static Widget trail(
    BuildContext context,
    List<String> parents,
    String current,
  ) => trailLandmark(
    trailList([
      for (final name in parents)
        crumbBefore(
          Icons.chevron_right,
          MaterialCrumb(slug: 'good-material', name: name),
        ),
      currentPage(current),
    ]),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenShop(slug: 'good-material', trail: trail);
}
// #endregion

// #region good-cupertino
/// The same trail of `CupertinoButton`s. `focusColor` gives them a focus ring
/// that stands out from the page (docs/flutter-limitations.md, FL-431). On
/// the web Space presses one and Enter does nothing (FL-002).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  static Widget trail(
    BuildContext context,
    List<String> parents,
    String current,
  ) => trailLandmark(
    trailList([
      for (final name in parents)
        crumbBefore(
          // Points the other way in a right-to-left layout, as
          // `Icons.chevron_right` does. `CupertinoIcons.chevron_right` does
          // not.
          CupertinoIcons.forward,
          TestId(
            'i16-good-cupertino-${name.toLowerCase()}',
            child: CupertinoButton(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              minimumSize: const Size.square(48),
              focusColor: CupertinoColors.label.resolveFrom(context),
              onPressed: () => goToPage(context, name),
              child: Text(name),
            ),
          ),
        ),
      currentPage(current),
    ]),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenShop(slug: 'good-cupertino', trail: trail);
}
// #endregion

// #region bad-current-looks-only
/// Defect: only its weight and colour tell the current page from the other
/// crumbs. A screen reader reads it as one more button.
class BadCurrentLooksOnly extends StatelessWidget {
  const BadCurrentLooksOnly({super.key});

  static Widget trail(
    BuildContext context,
    List<String> parents,
    String current,
  ) => trailLandmark(
    trailList([
      for (final name in parents)
        crumbBefore(
          Icons.chevron_right,
          MaterialCrumb(slug: 'bad-current-looks-only', name: name),
        ),
      MaterialCrumb(
        slug: 'bad-current-looks-only',
        name: current,
        style: TextButton.styleFrom(
          foregroundColor: Theme.of(context).colorScheme.onSurface,
          textStyle: const TextStyle(fontWeight: FontWeight.bold),
        ),
      ),
    ]),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenShop(slug: 'bad-current-looks-only', trail: trail);
}
// #endregion

// #region bad-no-landmark
/// Defect: nothing says that the crumbs are a breadcrumb trail. They are the
/// same list, with no landmark round it and no name.
class BadNoLandmark extends StatelessWidget {
  const BadNoLandmark({super.key});

  static Widget trail(
    BuildContext context,
    List<String> parents,
    String current,
  ) => trailList([
    for (final name in parents)
      crumbBefore(
        Icons.chevron_right,
        MaterialCrumb(slug: 'bad-no-landmark', name: name),
      ),
    currentPage(current),
  ]);

  @override
  Widget build(BuildContext context) =>
      const OpenShop(slug: 'bad-no-landmark', trail: trail);
}
// #endregion
