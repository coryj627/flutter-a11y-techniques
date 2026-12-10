/// Stable routes. Every example is addressable so each test layer can open
/// it directly: `/t/<id>/<slug>`. A test may add `?keylog=1` to an example's
/// address to show the key log (see [ExampleRoute.keyLog]).
abstract final class AppRoutes {
  static const catalog = '/';
  static const about = '/about';

  /// Stands in for an address that is not valid URI syntax.
  static const notFound = '/not-found';

  static String technique(String id) => '/t/$id';

  static String example(String id, String slug) => '/t/$id/$slug';
}

sealed class AppRoute {
  const AppRoute();

  /// Parses a route name. Unknown shapes become [NotFoundRoute].
  factory AppRoute.parse(String? name) {
    final Uri uri;
    final List<String> segments;
    try {
      uri = Uri.parse(name ?? '/');
      segments = uri.pathSegments;
    } on FormatException {
      // A malformed address, such as a bad percent-encoding (`/t/C01/%FF`),
      // is an unknown page, not a crash at startup.
      return const NotFoundRoute();
    }
    return switch (segments) {
      [] => const CatalogRoute(),
      ['about'] => const AboutRoute(),
      ['t', final id] => TechniqueRoute(id),
      ['t', final id, final slug] => ExampleRoute(
        id,
        slug,
        // Read without decoding the query, so a malformed one elsewhere in
        // it (`?x=%FF`) is ignored, as every query was before the flag.
        keyLog: uri.query.split('&').contains('keylog=1'),
      ),
      _ => const NotFoundRoute(),
    };
  }
}

class CatalogRoute extends AppRoute {
  const CatalogRoute();
}

class AboutRoute extends AppRoute {
  const AboutRoute();
}

class TechniqueRoute extends AppRoute {
  const TechniqueRoute(this.id);

  final String id;
}

class ExampleRoute extends AppRoute {
  const ExampleRoute(this.id, this.slug, {this.keyLog = false});

  final String id;
  final String slug;

  /// Whether the app shows the key log (`KeyLog`, in `widgets.dart`): a
  /// test-only flag, `?keylog=1` on the address, so a UI test can tell a key
  /// that did not arrive from a key the example ignored. Opened without it,
  /// the app never shows the log.
  final bool keyLog;
}

class NotFoundRoute extends AppRoute {
  const NotFoundRoute();
}
