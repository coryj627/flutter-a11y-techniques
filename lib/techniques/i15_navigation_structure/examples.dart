import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// Every example is a button that opens a small app on a screen of its own.
// The app has three main destinations, Home, Orders and Account, and a
// control that is on every screen and changes between them. The control is
// Flutter's own, used through its documented parameters. What it does not
// give is in docs/flutter-limitations.md and is not built here: on Android
// its destinations are buttons in no list, not tabs (FL-850), and on the web
// it is a list of tabs with no tab panels (FL-830), not of links (FL-831),
// each a Tab stop of its own with no arrow keys between them (FL-852). There
// is no Cupertino example: a keyboard cannot reach a CupertinoTabBar's tabs
// (FL-854).

// #region shared
/// One main destination of the app: its name, which is also its screen's
/// title, its icon, and its icon while it is the current one.
typedef Destination = ({
  String name,
  IconData icon,
  IconData currentIcon,
  String text,
  String action,
});

/// The app's destinations, in the order every screen shows them.
const List<Destination> destinations = [
  (
    name: 'Home',
    icon: Icons.home_outlined,
    currentIcon: Icons.home,
    text: 'Two parcels are on their way.',
    action: 'Track parcels',
  ),
  (
    name: 'Orders',
    icon: Icons.receipt_long_outlined,
    currentIcon: Icons.receipt_long,
    text: 'Three orders in the last 30 days.',
    action: 'Reorder tea',
  ),
  (
    name: 'Account',
    icon: Icons.person_outlined,
    currentIcon: Icons.person,
    text: 'Signed in as Sam Fern.',
    action: 'Change address',
  ),
];

/// Builds a screen of the app for the current destination, [index].
/// `onSelect` opens another.
typedef ScreenBuilder = Widget Function(
  BuildContext context,
  int index,
  ValueChanged<int> onSelect,
);

/// The example: a button, `i15-<slug>-open`, that opens the app on Home.
class OpenApp extends StatelessWidget {
  const OpenApp({super.key, required this.slug, required this.screen});

  final String slug;
  final ScreenBuilder screen;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: TestId(
        'i15-$slug-open',
        child: FilledButton(
          onPressed: () => Navigator.of(
            context,
          ).push(MaterialPageRoute<void>(builder: (_) => _App(screen: screen))),
          child: const Text('Open the app'),
        ),
      ),
    );
  }
}

/// Keeps the current destination, and gives the browser its document title.
class _App extends StatefulWidget {
  const _App({required this.screen});

  final ScreenBuilder screen;

  @override
  State<_App> createState() => _AppState();
}

class _AppState extends State<_App> {
  int _index = 0;

  @override
  Widget build(BuildContext context) => Title(
    title: destinations[_index].name,
    color: Theme.of(context).colorScheme.primary,
    child: widget.screen(
      context,
      _index,
      (index) => setState(() => _index = index),
    ),
  );
}

/// The page of the destination [index]: [heading], if it is given, a line of
/// text, a button, and how often the button was pressed.
///
/// The `FocusTraversalGroup` keeps the page's controls together for Tab.
/// Without it, on a page that scrolls, Tab goes to the bar in the middle of
/// the page (docs/flutter-limitations.md, FL-422).
class DestinationPage extends StatefulWidget {
  /// Each destination's page is a new one, with a count of its own.
  DestinationPage({required this.slug, required this.index, this.heading})
    : super(key: ValueKey(index));

  final String slug;
  final int index;
  final Widget? heading;

  @override
  State<DestinationPage> createState() => _DestinationPageState();
}

class _DestinationPageState extends State<DestinationPage> {
  int _activations = 0;

  @override
  Widget build(BuildContext context) {
    final destination = destinations[widget.index];
    return FocusTraversalGroup(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            ?widget.heading,
            Text(
              destination.text,
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            TestId(
              'i15-${widget.slug}-action',
              child: OutlinedButton(
                onPressed: () => setState(() => _activations++),
                child: Text(destination.action),
              ),
            ),
            Semantics(
              key: ValueKey<String>('i15-${widget.slug}-count'),
              identifier: 'i15-${widget.slug}-count',
              child: Text('Activations: $_activations'),
            ),
          ],
        ),
      ),
    );
  }
}

/// The screen's title in its app bar, as its level 1 heading (S06).
AppBar titleBar(int index) => AppBar(
  title: Semantics(headingLevel: 1, child: Text(destinations[index].name)),
);
// #endregion

// #region good-navigation-bar
/// Material's `NavigationBar`, in the same place on every screen with the
/// same destinations in the same order. Each has an icon and a visible name,
/// and says whether it is the current one. The bar comes after the page, so
/// nobody has to go past it to reach the page. The screen's title is a
/// heading.
///
/// On the web the bar is in a navigation landmark, which a screen reader can
/// jump to and past. Android and iOS have no landmarks, and there this adds
/// nothing (docs/flutter-limitations.md, FL-019). It has no label: there is
/// only one on the screen.
class GoodNavigationBar extends StatelessWidget {
  const GoodNavigationBar({super.key});

  static Widget screen(
    BuildContext context,
    int index,
    ValueChanged<int> onSelect,
  ) => Scaffold(
    appBar: titleBar(index),
    body: DestinationPage(slug: 'good-navigation-bar', index: index),
    bottomNavigationBar: Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.navigation,
      child: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: onSelect,
        destinations: [
          for (final destination in destinations)
            NavigationDestination(
              icon: Icon(destination.icon),
              selectedIcon: Icon(destination.currentIcon),
              label: destination.name,
            ),
        ],
      ),
    ),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenApp(slug: 'good-navigation-bar', screen: screen);
}
// #endregion

// #region bad-order-changes
/// Defect: the destinations are in a different order on each screen. The
/// current one moves to the front, and the others move along.
class BadOrderChanges extends StatelessWidget {
  const BadOrderChanges({super.key});

  static Widget screen(
    BuildContext context,
    int index,
    ValueChanged<int> onSelect,
  ) {
    final order = [
      index,
      for (var i = 0; i < destinations.length; i++)
        if (i != index) i,
    ];
    return Scaffold(
      appBar: titleBar(index),
      body: DestinationPage(slug: 'bad-order-changes', index: index),
      bottomNavigationBar: Semantics(
        container: true,
        explicitChildNodes: true,
        role: SemanticsRole.navigation,
        child: NavigationBar(
          selectedIndex: 0,
          onDestinationSelected: (place) => onSelect(order[place]),
          destinations: [
            for (final i in order)
              NavigationDestination(
                icon: Icon(destinations[i].icon),
                selectedIcon: Icon(destinations[i].currentIcon),
                label: destinations[i].name,
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) =>
      const OpenApp(slug: 'bad-order-changes', screen: screen);
}
// #endregion

// #region bad-no-current
/// Defect: a screen reader is not told which destination is the current one.
/// The bar is made of plain buttons, and only a filled icon says it.
class BadNoCurrent extends StatelessWidget {
  const BadNoCurrent({super.key});

  static Widget screen(
    BuildContext context,
    int index,
    ValueChanged<int> onSelect,
  ) => Scaffold(
    appBar: titleBar(index),
    body: DestinationPage(slug: 'bad-no-current', index: index),
    bottomNavigationBar: Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.navigation,
      child: Material(
        color: Theme.of(context).colorScheme.surfaceContainer,
        child: SafeArea(
          top: false,
          child: Row(
            children: [
              for (final (i, destination) in destinations.indexed)
                Expanded(
                  child: TextButton(
                    onPressed: () => onSelect(i),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          i == index
                              ? destination.currentIcon
                              : destination.icon,
                        ),
                        Text(destination.name),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenApp(slug: 'bad-no-current', screen: screen);
}
// #endregion

// #region bad-no-bypass
/// Defect: nothing lets the user skip the repeated destinations. They come
/// before the page on every screen, and there is neither a landmark round
/// them nor a heading after them: the page's title is only large text. Either
/// one would be enough, so the two are one defect. That the title is not a
/// heading is a fault of its own too (S05), which cannot be separated from
/// this one.
class BadNoBypass extends StatelessWidget {
  const BadNoBypass({super.key});

  static Widget screen(
    BuildContext context,
    int index,
    ValueChanged<int> onSelect,
  ) => Scaffold(
    appBar: AppBar(),
    body: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // The bar is not at the bottom of the screen, so it leaves no room
        // for what the system draws there.
        MediaQuery.removePadding(
          context: context,
          removeBottom: true,
          child: NavigationBar(
            selectedIndex: index,
            onDestinationSelected: onSelect,
            destinations: [
              for (final destination in destinations)
                NavigationDestination(
                  icon: Icon(destination.icon),
                  selectedIcon: Icon(destination.currentIcon),
                  label: destination.name,
                ),
            ],
          ),
        ),
        Expanded(
          child: DestinationPage(
            slug: 'bad-no-bypass',
            index: index,
            // Names the screen for Android, as an AppBar's title does (S06).
            heading: Semantics(
              namesRoute: true,
              child: Text(
                destinations[index].name,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
          ),
        ),
      ],
    ),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenApp(slug: 'bad-no-bypass', screen: screen);
}
// #endregion
