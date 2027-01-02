import 'package:flutter_a11y_techniques/app/routes.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/fake_catalog.dart';
import '../support/workarounds.dart';

/// [t] with other [examples], and other [platforms] if given.
Technique _with(
  Technique t,
  List<TechniqueExample> examples, {
  Map<AppPlatform, PlatformStatus>? platforms,
}) => Technique(
  id: t.id,
  title: t.title,
  group: t.group,
  summary: t.summary,
  platforms: platforms ?? t.platforms,
  wcag: t.wcag,
  examples: examples,
  sources: t.sources,
);

void main() {
  group('TechniqueRegistry', () {
    final registry = fakeRegistry();

    test('hides techniques that do not apply on a platform', () {
      final android = registry.grouped(AppPlatform.android);
      expect(android.keys, [TechniqueGroup.components]);

      final ios = registry.grouped(AppPlatform.ios);
      expect(ios.keys, [TechniqueGroup.interaction, TechniqueGroup.components]);
    });

    test('keeps limitation entries visible', () {
      final web = registry.grouped(AppPlatform.web);
      expect(web[TechniqueGroup.components]!.single.id, 'C01');
    });

    test('shows everything when the platform is unknown', () {
      expect(registry.grouped(null).values.expand((t) => t), hasLength(2));
    });

    test('finds techniques and examples', () {
      expect(registry.byId('C01')!.example('good-text'), isNotNull);
      expect(registry.byId('C01')!.example('nope'), isNull);
      expect(registry.byId('X99'), isNull);
    });
  });

  group('workarounds (D32)', () {
    final technique = fakeRegistry().byId('C01')!;
    const doc =
        'Top.\n\n## Workarounds\n\n'
        '${Workaround.firstSentence}\n\n| `workaround-html` | How |\n';

    test('run on the web only; every other example runs everywhere', () {
      for (final e in technique.examples) {
        for (final platform in [...AppPlatform.values, null]) {
          expect(
            e.runsOn(platform),
            e.slug != 'workaround-html' || platform == AppPlatform.web,
            reason: '${e.slug} on $platform',
          );
        }
      }
    });

    test('pass the check with a label, a section and a web limitation', () {
      expect(workaroundProblems(technique, doc), isEmpty);
    });

    test('fail it without the section, without the label, or with the '
        'section and no workaround', () {
      expect(workaroundProblems(technique, 'Top.'), hasLength(2));
      expect(
        workaroundProblems(
          technique,
          doc.replaceFirst(Workaround.firstSentence, 'A good example.'),
        ),
        ['the doc does not carry the label'],
      );
      expect(workaroundProblems(_with(technique, const []), doc), hasLength(1));
    });

    test('fail it where the web is not a limitation, for a slug that does '
        'not say the kind, and for a gap that is no sentence', () {
      expect(
        workaroundProblems(
          _with(
            technique,
            technique.examples,
            platforms: const {AppPlatform.web: PlatformStatus.applies()},
          ),
          doc,
        ).single,
        contains('limitation on the web'),
      );
      TechniqueExample html(String slug, String gap) =>
          TechniqueExample.workaround(
            slug: slug,
            title: 'x',
            variant: ExampleVariant.widgets,
            gap: gap,
            builder: (_) => throw StateError('not built'),
          );
      expect(
        workaroundProblems(
          _with(technique, [html('good-html', 'A gap.')]),
          doc,
        ),
        hasLength(1),
      );
      expect(
        workaroundProblems(_with(technique, [html('workaround-x', '')]), doc),
        hasLength(1),
      );
      expect(
        workaroundProblems(
          _with(technique, [
            TechniqueExample.good(
              slug: 'workaround-x',
              title: 'x',
              variant: ExampleVariant.widgets,
              builder: (_) => throw StateError('not built'),
            ),
          ]),
          'Top.',
        ),
        hasLength(1),
      );
    });
  });

  group('AppRoute.parse', () {
    test('parses each route shape', () {
      expect(AppRoute.parse('/'), isA<CatalogRoute>());
      expect(AppRoute.parse(null), isA<CatalogRoute>());
      expect(AppRoute.parse('/about'), isA<AboutRoute>());
      expect(
        AppRoute.parse('/t/C01'),
        isA<TechniqueRoute>().having((r) => r.id, 'id', 'C01'),
      );
      expect(
        AppRoute.parse(AppRoutes.example('C01', 'good-text')),
        isA<ExampleRoute>()
            .having((r) => r.id, 'id', 'C01')
            .having((r) => r.slug, 'slug', 'good-text'),
      );
      expect(AppRoute.parse('/nope'), isA<NotFoundRoute>());
      expect(AppRoute.parse('/t/C01/a/b'), isA<NotFoundRoute>());
      // Malformed percent-encoding or URI syntax is unknown, not a throw.
      for (final bad in ['/t/C01/%FF', '/t/%E0%A4%A/x', '/%', 'http://[::1']) {
        expect(AppRoute.parse(bad), isA<NotFoundRoute>(), reason: bad);
      }
    });
  });
}
