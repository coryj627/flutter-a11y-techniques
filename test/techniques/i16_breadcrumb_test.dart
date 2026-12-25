import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i16_breadcrumb/examples.dart';
import 'package:flutter_a11y_techniques/techniques/i16_breadcrumb/i16_breadcrumb.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I16 Breadcrumb (docs/specs/I16-breadcrumb.md, section 6). Each
/// example is a button that opens a small shop at its deepest page; these
/// tests open it, go up by the crumbs, and read what the framework gives a
/// screen reader and where the keyboard goes.
final _open = exampleOpener(i16Breadcrumb);

const _good = ['good-material', 'good-cupertino'];
const _bad = ['bad-current-looks-only', 'bad-no-landmark'];
const _all = [..._good, ..._bad];

const _homeText = 'Everything for a small garden.';
const _gardenText = 'Tools, pots and seeds.';
const _cansText = 'Three cans are in stock.';

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

Future<void> _openShop(WidgetTester tester, String slug) async {
  await tester.ensureVisible(byId('i16-$slug-open'));
  await tester.pumpAndSettle();
  await tester.tap(byId('i16-$slug-open'));
  await tester.pumpAndSettle();
  expect(find.text(_cansText), findsOneWidget, reason: '$slug opened');
}

Future<void> _press(WidgetTester tester, String slug, String crumb) async {
  await tester.tap(byId('i16-$slug-$crumb'));
  await tester.pumpAndSettle();
}

/// The words [name] in the trail: the page's title can be the same.
Finder _inTrail(String name) =>
    find.descendant(of: find.byType(Wrap), matching: find.text(name));

Future<void> _back(WidgetTester tester) async {
  await tester.tap(find.byType(BackButton));
  await tester.pumpAndSettle();
}

/// One node as a line: its role, its name, and whether it is a button, a
/// link, selected or a heading.
String _line(SemanticsData d) {
  final flags = d.flagsCollection;
  final name = (d.label.isEmpty ? d.tooltip : d.label).replaceAll('\n', ' ');
  return [
    if (d.role != SemanticsRole.none) '[${d.role.name}]',
    name,
    if (flags.isButton) 'button',
    if (flags.isLink) 'link',
    if (flags.isSelected == Tristate.isTrue) 'selected',
    if (d.headingLevel > 0) 'heading ${d.headingLevel}',
  ].join(' | ');
}

/// What a screen reader comes to, in its order, on the screen shown.
List<String> _reading(WidgetTester tester) => [
  for (final n in tester.semantics.simulatedAccessibilityTraversal())
    _line(n.getSemanticsData()),
];

/// The tree under the navigation landmark, or, with none, under the list:
/// each node as [_line] writes it, two spaces deeper than its parent.
List<String> _trail(WidgetTester tester) {
  final out = <String>[];
  void add(SemanticsNode node, int depth) {
    if (node.isMergedIntoParent) return;
    out.add('${'  ' * depth}${_line(node.getSemanticsData())}'.trimRight());
    node.visitChildren((child) {
      add(child, depth + 1);
      return true;
    });
  }

  SemanticsNode? found;
  void find(SemanticsNode node, SemanticsRole role) {
    if (node.getSemanticsData().role == role) found ??= node;
    node.visitChildren((child) {
      find(child, role);
      return true;
    });
  }

  final root = tester
      .binding
      .renderViews
      .first
      .owner!
      .semanticsOwner!
      .rootSemanticsNode!;
  find(root, SemanticsRole.navigation);
  if (found == null) find(root, SemanticsRole.list);
  if (found case final node?) add(node, 0);
  return out;
}

/// The words under the control that has keyboard focus; 'Back' for the app
/// bar's button, which has none.
String _focus() {
  final node = FocusManager.instance.primaryFocus;
  final context = node?.context;
  if (context == null || node is FocusScopeNode) return 'nothing';
  final out = <String>[];
  void visit(Element e) {
    if (e.widget case Text(:final data?)) out.add(data);
    e.visitChildren(visit);
  }

  (context as Element).visitChildren(visit);
  return out.isEmpty ? 'Back' : out.join(' ');
}

Future<String> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
  return _focus();
}

Future<List<String>> _tabs(WidgetTester tester, int n) async => [
  for (var i = 0; i < n; i++) await _key(tester, LogicalKeyboardKey.tab),
];

void main() {
  test('the technique has the examples named in the spec', () {
    expect(i16Breadcrumb.examples.map((e) => e.slug), _all);
    expect([
      for (final e in i16Breadcrumb.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect(i16Breadcrumb.examples.where((e) => e.isCustomSolution), isEmpty);
  });

  // For every example, good and bad: a bad one's defect is its one fault.
  group('every example', () {
    for (final slug in _all) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug: the example and each page of its shop meet the '
            'guidelines (${brightness.name})', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check() async {
            for (final guideline in [
              androidTapTargetGuideline,
              iOSTapTargetGuideline,
              labeledTapTargetGuideline,
              textContrastGuideline,
            ]) {
              await expectLater(tester, meetsGuideline(guideline));
            }
          }

          await check();
          await _openShop(tester, slug);
          await check();
          for (final crumb in ['garden', 'home']) {
            await _press(tester, slug, crumb);
            await check();
          }
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen the trail goes '
          'on to more lines, in order, and nothing overflows', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openShop(tester, slug);
        // The control: with room, it is on one line.
        final names = ['Home', 'Garden', 'Watering cans'];
        double top(String name) => tester.getCenter(_inTrail(name)).dy;
        expect({for (final n in names) top(n).round()}, hasLength(1));
        final order = _reading(tester);

        await tester.pumpWidget(const SizedBox());
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await _openShop(tester, slug);
        expect(tester.takeException(), isNull);
        expect(top('Watering cans'), greaterThan(top('Home') + 40));
        expect(_reading(tester), order);
        for (final crumb in ['garden', 'home']) {
          await _press(tester, slug, crumb);
          expect(tester.takeException(), isNull, reason: crumb);
        }
        handle.dispose();
      });
    }
  });

  group('the trail', () {
    const parents = [
      '    [listItem] |',
      '      Home | button',
      '    [listItem] |',
      '      Garden | button',
      '    [listItem] |',
    ];
    const landmark = ['[navigation] | Breadcrumb', '  [list] |'];

    for (final slug in _good) {
      testWidgets('$slug: a landmark named Breadcrumb, a list in it, a button '
          'for each page above, and the current page as text', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openShop(tester, slug);
        expect(_trail(tester), [
          ...landmark,
          ...parents,
          '      Watering cans',
        ]);
        // One level up the trail is one crumb shorter.
        await _press(tester, slug, 'garden');
        expect(_trail(tester), [
          ...landmark,
          ...parents.take(3),
          '      Garden',
        ]);
        // The top page has nothing above it.
        await _press(tester, slug, 'home');
        expect(_trail(tester), isEmpty);
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('bad-current-looks-only: the current page is one more button, '
        'with no state', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-current-looks-only');
      await _openShop(tester, 'bad-current-looks-only');
      expect(_trail(tester), [
        ...landmark,
        ...parents,
        '      Watering cans | button',
      ]);
      // It looks like the good example's current page: bold, in the colour of
      // the page's text.
      TextStyle styleOf(String text) {
        final found = tester.widget<RichText>(
          find.descendant(of: _inTrail(text), matching: find.byType(RichText)),
        );
        return found.text.style!;
      }

      final colors = Theme.of(tester.element(find.text(_cansText))).colorScheme;
      expect(styleOf('Watering cans').fontWeight, FontWeight.bold);
      expect(styleOf('Watering cans').color, colors.onSurface);
      expect(styleOf('Garden').fontWeight, isNot(FontWeight.bold));
      expect(styleOf('Garden').color, colors.primary);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-no-landmark: the same list with no landmark and no name', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-landmark');
      await _openShop(tester, 'bad-no-landmark');
      expect([
        for (final d in semanticsNodes(tester))
          if (d.role == SemanticsRole.navigation ||
              d.label.contains('Breadcrumb'))
            _line(d),
      ], isEmpty);
      // The rest is the good example's, line for line.
      expect(_trail(tester), [
        '[list] |',
        for (final line in [...parents, '      Watering cans'])
          line.substring(2),
      ]);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('what a screen reader comes to, in order: no separator, and '
        'the name a stop of its own (FL-320)', (tester) async {
      final handle = tester.ensureSemantics();
      for (final slug in _all) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openShop(tester, slug);
        expect(_reading(tester), [
          'Back | button',
          'Watering cans | heading 1',
          if (slug != 'bad-no-landmark') '[navigation] | Breadcrumb',
          'Home | button',
          'Garden | button',
          if (slug == 'bad-current-looks-only')
            'Watering cans | button'
          else
            'Watering cans',
          _cansText,
        ], reason: slug);
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('the separators', () {
    for (final (slug, trail) in [
      ('good-material', GoodMaterial.trail),
      ('good-cupertino', GoodCupertino.trail),
    ]) {
      testWidgets('$slug: in a right-to-left layout the trail runs from the '
          'right and its separators are drawn turned round', (tester) async {
        // The x scale each separator is drawn with, 1 where it is not turned.
        Future<List<double>> scales(TextDirection direction) async {
          await tester.pumpWidget(
            MaterialApp(
              key: ValueKey(direction),
              builder: (_, child) =>
                  Directionality(textDirection: direction, child: child!),
              home: ShopScreen(depth: 2, trail: trail),
            ),
          );
          final icons = find.descendant(
            of: find.byType(Wrap),
            matching: find.byType(Icon),
          );
          expect(icons, findsNWidgets(2));
          return [
            for (final icon in icons.evaluate())
              () {
                expect((icon.widget as Icon).semanticLabel, isNull);
                final turned = find.descendant(
                  of: find.byWidget(icon.widget),
                  matching: find.byType(Transform),
                );
                return turned.evaluate().isEmpty
                    ? 1.0
                    : tester.widget<Transform>(turned).transform.storage[0];
              }(),
          ];
        }

        double x(String name) => tester.getCenter(_inTrail(name)).dx;
        expect(await scales(TextDirection.rtl), [-1, -1]);
        expect(x('Home'), greaterThan(x('Garden')));
        // The control: left to right.
        expect(await scales(TextDirection.ltr), [1, 1]);
        expect(x('Home'), lessThan(x('Garden')));
      });
    }
  });

  group('each crumb opens the page it names, once', () {
    for (final slug in _all) {
      testWidgets('$slug: Garden, then Back goes to Home and out of the shop: '
          'no second copy of a page', (tester) async {
        await _open(tester, slug);
        await _openShop(tester, slug);
        await _press(tester, slug, 'garden');
        expect(find.text(_gardenText), findsOneWidget);
        await _back(tester);
        expect(find.text(_homeText), findsOneWidget);
        await _back(tester);
        expect(byId('i16-$slug-open'), findsOneWidget);
      });

      testWidgets('$slug: Home, past Garden, then Back leaves the shop', (
        tester,
      ) async {
        await _open(tester, slug);
        await _openShop(tester, slug);
        await _press(tester, slug, 'home');
        expect(find.text(_homeText), findsOneWidget);
        await _back(tester);
        expect(byId('i16-$slug-open'), findsOneWidget);
      });
    }

    testWidgets('bad-current-looks-only: the current crumb goes nowhere, and '
        'leaves no second copy of its page', (tester) async {
      const slug = 'bad-current-looks-only';
      await _open(tester, slug);
      await _openShop(tester, slug);
      await _press(tester, slug, 'watering-cans');
      expect(find.text(_cansText), findsOneWidget);
      // Back at once: a second copy would look the same, and any other crumb
      // would close it unseen.
      await _back(tester);
      expect(find.text(_gardenText), findsOneWidget);
      await _back(tester);
      expect(find.text(_homeText), findsOneWidget);
      await _back(tester);
      expect(byId('i16-$slug-open'), findsOneWidget);
      // The control, in a fresh shop: a crumb does act.
      await _openShop(tester, slug);
      await _press(tester, slug, 'garden');
      expect(find.text(_gardenText), findsOneWidget);
    });
  });

  group('keyboard', () {
    for (final slug in _all) {
      testWidgets('$slug: Tab stops on each crumb that is a control, in order, '
          'and round to Back', (tester) async {
        await _open(tester, slug);
        await _openShop(tester, slug);
        final stops = [
          'Back',
          'Home',
          'Garden',
          if (slug == 'bad-current-looks-only') 'Watering cans',
        ];
        expect(await _tabs(tester, stops.length + 1), [...stops, 'Back']);
      }, variant: _platforms);

      for (final key in [LogicalKeyboardKey.enter, LogicalKeyboardKey.space]) {
        testWidgets('$slug: ${key.keyLabel == ' ' ? 'Space' : key.keyLabel} '
            'opens the page', (tester) async {
          await _open(tester, slug);
          await _openShop(tester, slug);
          expect((await _tabs(tester, 3)).last, 'Garden');
          await _key(tester, key);
          expect(find.text(_gardenText), findsOneWidget);
        }, variant: _platforms);
      }
    }

    testWidgets('good-material and good-cupertino: a crumb with keyboard focus '
        'has a line in the text colour round it, and none without', (
      tester,
    ) async {
      await _open(tester, 'good-material');
      await _openShop(tester, 'good-material');
      BorderSide side() =>
          (tester
                      .widget<Material>(
                        find.descendant(
                          of: byId('i16-good-material-home'),
                          matching: find.byType(Material),
                        ),
                      )
                      .shape!
                  as OutlinedBorder)
              .side;
      final colors = Theme.of(tester.element(find.text(_cansText))).colorScheme;
      expect(side(), BorderSide.none);
      expect((await _tabs(tester, 2)).last, 'Home');
      expect(side(), BorderSide(color: colors.onSurface, width: 2));

      await tester.pumpWidget(const SizedBox());
      await _open(tester, 'good-cupertino');
      await _openShop(tester, 'good-cupertino');
      BorderSide ring() {
        final box = tester.widget<DecoratedBox>(
          find.descendant(
            of: byId('i16-good-cupertino-home'),
            matching: find.byType(DecoratedBox),
          ),
        );
        return ((box.decoration as ShapeDecoration).shape as OutlinedBorder)
            .side;
      }

      expect(ring(), BorderSide.none);
      expect((await _tabs(tester, 2)).last, 'Home');
      // Black on a light page.
      expect(ring().color.toARGB32(), 0xFF000000);
      expect(ring().style, BorderStyle.solid);
      expect(ring().width, greaterThanOrEqualTo(2));
    });

    testWidgets('good-cupertino: a crumb has no action for Enter on the web '
        '(FL-002); good-material\'s has one', (tester) async {
      // Written to fail when CupertinoButton takes ButtonActivateIntent, the
      // intent Enter is mapped to on the web.
      Future<bool> takes(String slug) async {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openShop(tester, slug);
        final text = tester.element(
          find.descendant(
            of: byId('i16-$slug-home'),
            matching: find.text('Home'),
          ),
        );
        return Actions.maybeFind<ButtonActivateIntent>(text) != null;
      }

      expect(await takes('good-cupertino'), isFalse);
      expect(await takes('good-material'), isTrue);
    });
  });

  group('the SDK alone', () {
    Future<void> show(WidgetTester tester, Widget child) => tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: Center(child: child)),
      ),
    );

    testWidgets('TextButton.isSemanticButton null takes the button flag away, '
        'and a link merged round it is a link only; CupertinoButton has no '
        'such parameter and stays a button (FL-221)', (tester) async {
      // A measurement, not a way to build a crumb: a role given to a control
      // by hand is a custom solution (docs/custom-solutions.md).
      final handle = tester.ensureSemantics();
      Future<String> line(Widget button) async {
        await show(tester, button);
        return _line(
          tester.getSemantics(find.text('Garden')).getSemanticsData(),
        );
      }

      Widget text(bool? semantic) => TextButton(
        isSemanticButton: semantic,
        onPressed: () {},
        child: const Text('Garden'),
      );
      Widget link(Widget child) => MergeSemantics(
        child: Semantics(
          link: true,
          linkUrl: Uri.parse('#/garden'),
          child: child,
        ),
      );
      final cupertino = CupertinoButton(
        onPressed: () {},
        child: const Text('Garden'),
      );
      expect(await line(text(true)), 'Garden | button');
      expect(await line(text(null)), 'Garden');
      expect(await line(link(text(null))), 'Garden | link');
      expect(await line(link(text(true))), 'Garden | button | link');
      expect(await line(link(cupertino)), 'Garden | button | link');
      handle.dispose();
    });

    testWidgets('a second navigation landmark on a screen: the framework asks '
        'for a label on each', (tester) async {
      Widget nav(String? label) => Semantics(
        container: true,
        explicitChildNodes: true,
        role: SemanticsRole.navigation,
        label: label,
        child: Text('in ${label ?? 'no label'}'),
      );
      final handle = tester.ensureSemantics();
      await show(tester, Column(children: [nav('Main'), nav('Breadcrumb')]));
      expect(tester.takeException(), isNull);
      await show(tester, Column(children: [nav(null), nav('Breadcrumb')]));
      expect(
        tester.takeException().toString(),
        contains('navigation landmark role should have a unique label'),
      );
      handle.dispose();
    });
  });
}
