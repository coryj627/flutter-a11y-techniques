import 'package:flutter/material.dart';

import '../catalog/registry.dart';
import '../catalog/technique.dart';
import 'routes.dart';
import 'screens.dart';
import 'widgets.dart';

class A11yTechniquesApp extends StatefulWidget {
  const A11yTechniquesApp({
    super.key,
    required this.registry,
    this.platform,
    this.initialRoute,
  });

  final TechniqueRegistry registry;

  /// The platform whose techniques are shown. Null shows every technique.
  final AppPlatform? platform;

  final String? initialRoute;

  @override
  State<A11yTechniquesApp> createState() => _A11yTechniquesAppState();
}

class _A11yTechniquesAppState extends State<A11yTechniquesApp> {
  /// Whether the key log is shown: set, for the rest of the app's run, once
  /// an example is opened with the test-only flag ([ExampleRoute.keyLog]).
  final _keyLog = ValueNotifier<bool>(false);

  TechniqueRegistry get registry => widget.registry;
  AppPlatform? get platform => widget.platform;

  @override
  void dispose() {
    _keyLog.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: appName,
      theme: ThemeData(colorSchemeSeed: Colors.indigo),
      darkTheme: ThemeData(
        colorSchemeSeed: Colors.indigo,
        brightness: Brightness.dark,
      ),
      initialRoute: widget.initialRoute,
      onGenerateRoute: _routeFor,
      // Above the Navigator, so a modal route, such as a PopupMenuButton's
      // menu, which takes the page under it out of the accessibility tree,
      // leaves the key log in it.
      builder: (context, child) => KeyLogHost(
        shown: _keyLog,
        // Its policy is the Navigator's too, and so that of every route: of a
        // press of Tab in a page's app bar, on a page that has just opened,
        // and going round. The page's body has a group of its own.
        child: FocusTraversalGroup(
          policy: ReadingOrderTraversalPolicy(
            requestFocusCallback: focusInView,
          ),
          child: child!,
        ),
      ),
      onGenerateInitialRoutes: (name) => [
        for (final ancestor in _historyFor(name))
          _routeFor(RouteSettings(name: ancestor)),
      ],
    );
  }

  Route<void> _routeFor(RouteSettings settings) {
    // The Navigator parses every route name as a URI when it reports the
    // current route, and throws on one that is not valid URI syntax. Such an
    // address is shown as not found under a name that does parse.
    final name = settings.name;
    final parses = name == null || Uri.tryParse(name) != null;
    return MaterialPageRoute<void>(
      settings: parses
          ? settings
          : RouteSettings(
              name: AppRoutes.notFound,
              arguments: settings.arguments,
            ),
      builder: (_) =>
          _screenFor(parses ? AppRoute.parse(name) : const NotFoundRoute()),
    );
  }

  /// The screens that sit under a deep link, oldest first, so Back from a
  /// directly opened example goes to its technique and then the catalog.
  ///
  /// Flutter's default splits the path at every `/`, which would put `/t`
  /// (not a screen) into the history as a "Page not found" page. Only screens
  /// that exist are included here.
  List<String> _historyFor(String name) {
    final technique = switch (AppRoute.parse(name)) {
      ExampleRoute(:final id) => registry.byId(id),
      _ => null,
    };
    return [
      if (AppRoute.parse(name) is! CatalogRoute) AppRoutes.catalog,
      if (technique != null) AppRoutes.technique(technique.id),
      name,
    ];
  }

  Widget _screenFor(AppRoute route) {
    switch (route) {
      case CatalogRoute():
        return CatalogScreen(registry: registry, platform: platform);
      case AboutRoute():
        return const AboutScreen();
      case TechniqueRoute(:final id):
        final technique = registry.byId(id);
        if (technique == null) return const NotFoundScreen();
        return TechniqueScreen(technique: technique, platform: platform);
      case ExampleRoute(:final id, :final slug, :final keyLog):
        if (keyLog && !_keyLog.value) {
          // A route may be built while the Navigator builds: show the log
          // after the frame.
          WidgetsBinding.instance.addPostFrameCallback(
            (_) => _keyLog.value = true,
          );
        }
        final technique = registry.byId(id);
        final example = technique?.example(slug);
        if (technique == null || example == null) {
          return const NotFoundScreen();
        }
        return ExampleScreen(
          technique: technique,
          example: example,
          platform: platform,
        );
      case NotFoundRoute():
        return const NotFoundScreen();
    }
  }
}
