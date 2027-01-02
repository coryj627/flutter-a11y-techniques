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
    const row = '| `workaround-html` | How |\n';
    const good = '\n## Good examples\n\n| `good-semantics` | How |\n';
    const bad = '\n## Bad examples\n\n| `bad-no-role` | How |\n';
    const label = '\n## Workarounds\n\n${Workaround.firstSentence}\n\n';
    const doc = 'Top.\n$good$bad$label$row\n## Sources\n\nNone.\n';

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
      expect(workaroundProblems(technique, 'Top.'), [
        'the doc has no "## Workarounds" section',
      ]);
      expect(
        workaroundProblems(
          technique,
          doc.replaceFirst(Workaround.firstSentence, 'A good example.'),
        ),
        ['the "## Workarounds" section does not carry the label'],
      );
      expect(
        workaroundProblems(_with(technique, const []), doc).single,
        contains('the catalog has no workaround'),
      );
    });

    test('fail it with the label outside the section', () {
      for (final elsewhere in [
        '${Workaround.firstSentence}\n$good$bad\n## Workarounds\n\n$row',
        'Top.\n$good$bad\n## Workarounds\n\n$row'
            '\n## Sources\n\n${Workaround.firstSentence}\n',
      ]) {
        expect(workaroundProblems(technique, elsewhere), [
          'the "## Workarounds" section does not carry the label',
        ]);
      }
    });

    test('fail it where the rows are not the registered workarounds', () {
      String rows(String these) => 'Top.\n$good$bad$label$these';
      for (final wrong in [
        '',
        'In words: `workaround-html`.\n',
        '$row$row',
        '$row| `workaround-other` | How |\n',
        '$row| `good-semantics` | How |\n',
        '| `workaround-other` | How |\n',
      ]) {
        expect(
          workaroundProblems(technique, rows(wrong)).single,
          contains('the workarounds in the catalog are [workaround-html]'),
          reason: wrong,
        );
      }
    });

    test('fail it with a workaround among the good or the bad examples', () {
      // The case the whole-doc check let through: the section is there, with
      // the label, and its row is in another one.
      expect(workaroundProblems(technique, 'Top.\n$good$row$bad$label'), [
        contains('rows of the "## Workarounds" section are []'),
        'workaround-html: a workaround is not a row of "## Good examples"',
      ]);
      expect(workaroundProblems(technique, 'Top.\n$good$bad$row$label$row'), [
        'workaround-html: a workaround is not a row of "## Bad examples"',
      ]);
      // And where the catalog has none at all.
      expect(
        workaroundProblems(_with(technique, const []), 'Top.\n$good$row'),
        ['workaround-html: a workaround is not a row of "## Good examples"'],
      );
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
          'Top.\n$label| `good-html` | How |\n',
        ).single,
        contains('starts with "workaround-"'),
      );
      expect(
        workaroundProblems(
          _with(technique, [html('workaround-x', '')]),
          'Top.\n$label| `workaround-x` | How |\n',
        ).single,
        contains('the gap is one sentence'),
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
        ).single,
        contains('starts with "good-"'),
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
