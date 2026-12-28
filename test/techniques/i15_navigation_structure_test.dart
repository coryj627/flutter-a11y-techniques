import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i15_navigation_structure/examples.dart';
import 'package:flutter_a11y_techniques/techniques/i15_navigation_structure/i15_navigation_structure.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I15 Navigation structure (docs/specs/I15-navigation-structure.md,
/// section 6). Each example is a button that opens an app of three screens;
/// these tests open it, change screen, and read what the framework gives a
/// screen reader and where the keyboard goes.
final _open = exampleOpener(i15NavigationStructure);

const _all = [
  'good-navigation-bar',
  'bad-order-changes',
  'bad-no-current',
  'bad-no-bypass',
];

/// The examples whose control is a `NavigationBar`.
const _bars = ['good-navigation-bar', 'bad-order-changes', 'bad-no-bypass'];

const _names = ['Home', 'Orders', 'Account'];
const _texts = [
  'Two parcels are on their way.',
  'Three orders in the last 30 days.',
  'Signed in as Sam Fern.',
];
const _actions = ['Track parcels', 'Reorder tea', 'Change address'];

/// The test clears the platform itself, before the framework checks that a
/// test has put it back.
Future<void> _as(TargetPlatform platform, Future<void> Function() body) async {
  debugDefaultTargetPlatformOverride = platform;
  try {
    await body();
  } finally {
    debugDefaultTargetPlatformOverride = null;
  }
}

Future<void> _openApp(WidgetTester tester, String slug) async {
  await tester.ensureVisible(byId('i15-$slug-open'));
  await tester.pumpAndSettle();
  await tester.tap(byId('i15-$slug-open'));
  await tester.pumpAndSettle();
  expect(find.text(_texts[0]), findsOneWidget, reason: '$slug opened on Home');
}

/// The visible name of the destination [name], in the bar: the screen's
/// title can be the same word.
Finder _destination(String name) => find.descendant(
  of: find.byWidgetPredicate((w) => w is NavigationBar || w is TextButton),
  matching: find.text(name),
);

Future<void> _choose(WidgetTester tester, String name) async {
  await tester.tap(_destination(name));
  await tester.pumpAndSettle();
  expect(find.text(_texts[_names.indexOf(name)]), findsOneWidget);
}

/// The flags that `_line` tells in its own words, or that say nothing here:
/// that a control is enabled, and that it can take keyboard focus.
const _known = {
  'isButton',
  'hasSelectedState',
  'isSelected',
  'hasEnabledState',
  'isEnabled',
  'isFocusable',
};

/// One node as a line: its role, its name with line breaks as spaces,
/// whether it is a button, selected, or a heading, and whatever else it
/// says: a value, a hint, a tooltip that is not the name, every action but
/// taking keyboard focus and a button's tap, and every flag but the `_known`.
String _line(SemanticsData d) {
  final flags = d.flagsCollection;
  final name = (d.label.isEmpty ? d.tooltip : d.label).replaceAll('\n', ' ');
  return [
    if (d.role != SemanticsRole.none) '[${d.role.name}]',
    if (name.isNotEmpty) name,
    if (flags.isButton) 'button',
    if (flags.isSelected == Tristate.isTrue) 'selected',
    if (flags.isSelected == Tristate.isFalse) 'not selected',
    if (d.headingLevel > 0) 'heading ${d.headingLevel}',
    if (d.value.isNotEmpty) 'value ${d.value}',
    if (d.hint.isNotEmpty) 'hint ${d.hint}',
    if (d.tooltip.isNotEmpty && d.tooltip != name) 'tooltip ${d.tooltip}',
    for (final action in SemanticsAction.values)
      if (d.hasAction(action) &&
          action != SemanticsAction.focus &&
          !(action == SemanticsAction.tap && flags.isButton))
        'can ${action.name}',
    for (final flag in flags.toStrings())
      if (!_known.contains(flag) && !(flag == 'isHeader' && d.headingLevel > 0))
        flag,
  ].join(' | ');
}

/// What a screen reader comes to, in its order, on the screen shown.
List<String> _reading(WidgetTester tester) => [
  for (final n in tester.semantics.simulatedAccessibilityTraversal())
    _line(n.getSemanticsData()),
];

/// What the other nodes say, those that `_reading` passes over: each with a
/// line that is not empty. A role that holds others is here, and so is any
/// other that nobody thought of.
List<String> _passedOver(WidgetTester tester) {
  final read = {
    for (final n in tester.semantics.simulatedAccessibilityTraversal()) n.id,
  };
  final out = <String>[];
  bool visit(SemanticsNode n) {
    if (!n.isMergedIntoParent && !read.contains(n.id)) {
      final line = _line(n.getSemanticsData());
      if (line.isNotEmpty) out.add(line);
    }
    n.visitChildren(visit);
    return true;
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return out;
}

/// The nodes with a role of their own that hold others: landmarks and lists.
List<SemanticsData> _withRole(WidgetTester tester, SemanticsRole role) => [
  for (final d in semanticsNodes(tester))
    if (d.role == role) d,
];

List<String> _headings(WidgetTester tester) => [
  for (final d in semanticsNodes(tester))
    if (d.flagsCollection.isHeader || d.headingLevel > 0) d.label,
];

/// The words under the control that has keyboard focus.
String _focus() {
  final context = FocusManager.instance.primaryFocus?.context;
  if (context == null || FocusManager.instance.primaryFocus is FocusScopeNode) {
    return 'nothing';
  }
  final out = <String>[];
  void visit(Element e) {
    if (e.widget case Text(:final data?)) out.add(data);
    e.visitChildren(visit);
  }

  (context as Element).visitChildren(visit);
  return out.isEmpty ? 'Back' : out.join(' ');
}

Future<String> _press(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
  return _focus();
}

/// The stops of [n] presses of Tab from the top of the screen.
Future<List<String>> _tabs(WidgetTester tester, int n) async => [
  for (var i = 0; i < n; i++) await _press(tester, LogicalKeyboardKey.tab),
];

void main() {
  test('the technique has the examples named in the spec', () {
    expect(i15NavigationStructure.examples.map((e) => e.slug), _all);
    expect(
      [
        for (final e in i15NavigationStructure.examples)
          if (e.kind == ExampleKind.good) e.slug,
      ],
      ['good-navigation-bar'],
    );
    expect(
      i15NavigationStructure.examples.where((e) => e.isCustomSolution),
      isEmpty,
    );
  });

  // For every example, good and bad: a bad one's defect is its one fault,
  // and nothing else may fail.
  group('every example', () {
    for (final slug in _all) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug: the example and each screen of its app meet the '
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
          await _openApp(tester, slug);
          await check();
          for (final name in ['Orders', 'Account']) {
            await _choose(tester, name);
            await check();
          }
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen nothing '
          'overflows', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await _openApp(tester, slug);
        expect(tester.takeException(), isNull);
        for (final name in ['Orders', 'Account']) {
          await _choose(tester, name);
          expect(tester.takeException(), isNull, reason: name);
        }
      });
    }
  });

  group('what a screen reader comes to, in order', () {
    for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
      List<String> page(int i) => [
        _texts[i],
        '${_actions[i]} | button',
        'Activations: 0',
      ];
      // An AppBar's title names the screen on Android, and not on iOS (S06).
      String title(int i) =>
          '${_names[i]} | heading 1'
          '${platform == TargetPlatform.android ? ' | namesRoute' : ''}';
      String at(int i, int current, {int? place}) =>
          '[tab] | ${_names[i]} Tab ${(place ?? i) + 1} of 3 | button | '
          '${i == current ? 'selected' : 'not selected'}';

      Future<void> expectScreens(
        WidgetTester tester,
        String slug,
        List<String> Function(int current) expected,
      ) => _as(platform, () async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openApp(tester, slug);
        for (var i = 0; i < 3; i++) {
          if (i > 0) await _choose(tester, _names[i]);
          expect(_reading(tester), expected(i), reason: '$slug ${_names[i]}');
          // The rest that says something: the route, the scroll view, and
          // what is round the destinations. Nothing else is there.
          expect(_passedOver(tester), switch (slug) {
            'bad-no-bypass' => [
              'scopesRoute',
              '[tabBar]',
              'hasImplicitScrolling',
            ],
            'bad-no-current' => [
              'scopesRoute',
              'hasImplicitScrolling',
              '[navigation]',
            ],
            _ => [
              'scopesRoute',
              'hasImplicitScrolling',
              '[navigation]',
              '[tabBar]',
            ],
          }, reason: '$slug ${_names[i]}');
        }
        handle.dispose();
      });

      testWidgets('good-navigation-bar (${platform.name}): the page first, '
          'then the destinations, in one order on every screen, the current '
          'one selected', (tester) async {
        await expectScreens(
          tester,
          'good-navigation-bar',
          (i) => [
            'Back | button',
            title(i),
            ...page(i),
            for (var d = 0; d < 3; d++) at(d, i),
          ],
        );
      });

      testWidgets('bad-order-changes (${platform.name}): the current '
          'destination is first on every screen', (tester) async {
        await expectScreens(tester, 'bad-order-changes', (i) {
          final order = [
            i,
            for (var d = 0; d < 3; d++)
              if (d != i) d,
          ];
          return [
            'Back | button',
            title(i),
            ...page(i),
            for (final (place, d) in order.indexed) at(d, i, place: place),
          ];
        });
      });

      testWidgets('bad-no-current (${platform.name}): the same three buttons '
          'on every screen, none with a state', (tester) async {
        await expectScreens(
          tester,
          'bad-no-current',
          (i) => [
            'Back | button',
            title(i),
            ...page(i),
            for (final name in _names) '$name | button',
          ],
        );
      });

      testWidgets('bad-no-bypass (${platform.name}): the destinations come '
          'before the page, whose title is no heading', (tester) async {
        await expectScreens(
          tester,
          'bad-no-bypass',
          (i) => [
            'Back | button',
            for (var d = 0; d < 3; d++) at(d, i),
            '${_names[i]} | namesRoute',
            ...page(i),
          ],
        );
      });
    }
  });

  testWidgets('control: a role that nobody listed, on a node that the '
      'reading passes over, is seen', (tester) async {
    final handle = tester.ensureSemantics();
    Future<List<String>> round(Widget Function(Widget page) wrap) async {
      await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: wrap(const Text('The page')))),
      );
      expect(_reading(tester), ['The page']);
      return _passedOver(tester);
    }

    expect(await round((page) => page), ['scopesRoute']);
    for (final role in [SemanticsRole.main, SemanticsRole.list]) {
      expect(
        await round(
          (page) => Semantics(
            container: true,
            explicitChildNodes: true,
            role: role,
            child: page,
          ),
        ),
        ['scopesRoute', '[${role.name}]'],
      );
    }
    handle.dispose();
  });

  group('skipping the destinations', () {
    testWidgets('every example but bad-no-bypass has one navigation landmark, '
        'with no name, and its title as the one heading', (tester) async {
      final handle = tester.ensureSemantics();
      for (final slug in _all) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openApp(tester, slug);
        final landmarks = _withRole(tester, SemanticsRole.navigation);
        if (slug == 'bad-no-bypass') {
          // The defect: neither.
          expect(landmarks, isEmpty, reason: slug);
          expect(_headings(tester), isEmpty, reason: slug);
          expect(find.text('Home'), findsNWidgets(2), reason: 'title, bar');
        } else {
          expect(landmarks, hasLength(1), reason: slug);
          expect(landmarks.single.label, isEmpty, reason: slug);
          expect(_headings(tester), ['Home'], reason: slug);
        }
      }
      handle.dispose();
    });

    // The control for bad-no-bypass, on the SDK alone: the same screen with
    // only a heading after the destinations, and with only a landmark round
    // them. Either one is there to be used. What each platform does with
    // them is in the probe (docs/evidence/probes/i15/, p16 to p18).
    for (final (heading, landmark) in [
      (false, false),
      (true, false),
      (false, true),
    ]) {
      testWidgets('control: heading $heading, landmark $landmark', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        Widget bar = NavigationBar(
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home), label: 'Home'),
            NavigationDestination(icon: Icon(Icons.list), label: 'Orders'),
          ],
        );
        if (landmark) {
          bar = Semantics(
            container: true,
            explicitChildNodes: true,
            role: SemanticsRole.navigation,
            child: bar,
          );
        }
        const title = Text('The page');
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Column(
                children: [
                  bar,
                  if (heading)
                    Semantics(headingLevel: 1, child: title)
                  else
                    title,
                ],
              ),
            ),
          ),
        );
        expect(_headings(tester), heading ? ['The page'] : isEmpty);
        expect(
          _withRole(tester, SemanticsRole.navigation),
          hasLength(landmark ? 1 : 0),
        );
        // A heading that is there is the first stop after the destinations.
        expect(
          _reading(tester).last,
          heading ? 'The page | heading 1' : 'The page',
        );
        handle.dispose();
      });
    }
  });

  group('a NavigationBar\'s roles (FL-830, FL-850)', () {
    for (final slug in _bars) {
      testWidgets('$slug: one unnamed tab bar of three tabs, and no tab '
          'panel', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openApp(tester, slug);
        final bars = _withRole(tester, SemanticsRole.tabBar);
        expect(bars, hasLength(1));
        expect(bars.single.label, isEmpty);
        expect(_withRole(tester, SemanticsRole.tab), hasLength(3));
        expect(_withRole(tester, SemanticsRole.tabPanel), isEmpty);
        handle.dispose();
      });
    }

    testWidgets('bad-no-current\'s buttons are in no tab bar', (tester) async {
      final handle = tester.ensureSemantics();
      await _open(tester, 'bad-no-current');
      await _openApp(tester, 'bad-no-current');
      expect(_withRole(tester, SemanticsRole.tabBar), isEmpty);
      expect(_withRole(tester, SemanticsRole.tab), isEmpty);
      handle.dispose();
    });
  });

  group('none of four navigation widgets gives links (FL-831)', () {
    // The SDK's own widgets, not the examples: the web status rests on
    // all four, so this fails when one of them gives links.
    const icon = Icon(Icons.home);
    final widgets = <String, Widget>{
      'NavigationBar': Scaffold(
        bottomNavigationBar: NavigationBar(
          destinations: [
            for (final n in _names) NavigationDestination(icon: icon, label: n),
          ],
        ),
      ),
      'BottomNavigationBar': Scaffold(
        bottomNavigationBar: BottomNavigationBar(
          items: [
            for (final n in _names)
              BottomNavigationBarItem(icon: icon, label: n),
          ],
        ),
      ),
      'NavigationRail': Scaffold(
        body: NavigationRail(
          selectedIndex: 0,
          labelType: NavigationRailLabelType.all,
          destinations: [
            for (final n in _names)
              NavigationRailDestination(icon: icon, label: Text(n)),
          ],
        ),
      ),
      'NavigationDrawer': Scaffold(
        body: NavigationDrawer(
          children: [
            for (final n in _names)
              NavigationDrawerDestination(icon: icon, label: Text(n)),
          ],
        ),
      ),
    };
    for (final MapEntry(key: name, value: widget) in widgets.entries) {
      testWidgets(name, (tester) async {
        final handle = tester.ensureSemantics();
        await tester.pumpWidget(MaterialApp(home: widget));
        for (final (i, n) in _names.indexed) {
          final data = tester.getSemantics(find.text(n)).getSemanticsData();
          expect(data.label, '$n\nTab ${i + 1} of 3');
          expect(data.flagsCollection.isLink, isFalse);
          expect(data.linkUrl, isNull);
          expect(
            data.role,
            name == 'NavigationBar' ? SemanticsRole.tab : SemanticsRole.none,
          );
        }
        expect(
          _withRole(tester, SemanticsRole.tabBar),
          hasLength(name == 'NavigationBar' ? 1 : 0),
        );
        handle.dispose();
      });
    }
  });

  group('keyboard', () {
    for (final slug in _all) {
      testWidgets('$slug: Tab stops on every control in the reading order, '
          'and on each destination', (tester) async {
        await _open(tester, slug);
        await _openApp(tester, slug);
        expect(
          await _tabs(tester, 6),
          slug == 'bad-no-bypass'
              ? ['Back', ..._names, _actions[0], 'Back']
              : ['Back', _actions[0], ..._names, 'Back'],
        );
      });

      testWidgets('$slug: Enter and Space open the destination, and focus '
          'stays in the bar', (tester) async {
        await _open(tester, slug);
        await _openApp(tester, slug);
        await _tabs(tester, slug == 'bad-no-bypass' ? 3 : 4);
        expect(_focus(), 'Orders');
        final afterEnter = await _press(tester, LogicalKeyboardKey.enter);
        expect(find.text(_texts[1]), findsOneWidget);
        // In bad-order-changes focus stays on the second place, where Home
        // now is: the destination moved away from under it.
        expect(afterEnter, slug == 'bad-order-changes' ? 'Home' : 'Orders');
        expect(await _press(tester, LogicalKeyboardKey.tab), 'Account');
        await _press(tester, LogicalKeyboardKey.space);
        expect(find.text(_texts[2]), findsOneWidget);
      });
    }

    for (final platform in [TargetPlatform.android, TargetPlatform.iOS]) {
      testWidgets('good-navigation-bar (${platform.name}): Left and Right '
          'move between the destinations without opening one, Home and End '
          'do nothing (FL-852)', (tester) async {
        await _as(platform, () async {
          await _open(tester, 'good-navigation-bar');
          await _openApp(tester, 'good-navigation-bar');
          await _tabs(tester, 3);
          expect(_focus(), 'Home');
          final stops = [
            for (final key in [
              LogicalKeyboardKey.arrowRight,
              LogicalKeyboardKey.arrowRight,
              LogicalKeyboardKey.arrowRight,
              LogicalKeyboardKey.home,
              LogicalKeyboardKey.arrowLeft,
              LogicalKeyboardKey.end,
            ])
              await _press(tester, key),
          ];
          expect(stops, [
            'Orders',
            'Account',
            'Account',
            'Account',
            'Orders',
            'Orders',
          ]);
          expect(find.text(_texts[0]), findsOneWidget, reason: 'still Home');
        });
      });
    }

    testWidgets('the page\'s button counts, and each page has its own count', (
      tester,
    ) async {
      for (final slug in _all) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openApp(tester, slug);
        await tester.tap(byId('i15-$slug-action'));
        await tester.pumpAndSettle();
        expect(countOf(tester, 'i15-$slug-count'), 1);
        await _choose(tester, 'Orders');
        expect(countOf(tester, 'i15-$slug-count'), 0);
      }
    });
  });

  // FL-422, for a bar under the page and not above it: once a page has
  // scrolled, Tab goes to the bar before the page's last control, unless the
  // page is in a FocusTraversalGroup, as DestinationPage is.
  group('the bar under a page that scrolls (FL-422)', () {
    Future<List<String>> stops(
      WidgetTester tester, {
      required bool group,
    }) async {
      final page = SingleChildScrollView(
        child: Column(
          children: [
            for (var i = 1; i <= 30; i++)
              TextButton(onPressed: () {}, child: Text('Row $i')),
          ],
        ),
      );
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: group ? FocusTraversalGroup(child: page) : page,
            bottomNavigationBar: NavigationBar(
              destinations: [
                for (final d in destinations)
                  NavigationDestination(icon: Icon(d.icon), label: d.name),
              ],
            ),
          ),
        ),
      );
      Focus.of(tester.element(find.text('Row 27'))).requestFocus();
      await tester.pumpAndSettle();
      return _tabs(tester, 6);
    }

    testWidgets('without the group a destination comes before the last row', (
      tester,
    ) async {
      final got = await stops(tester, group: false);
      expect(got, contains('Home'));
      expect(got.indexOf('Home'), lessThan(got.indexOf('Row 30')));
    });

    testWidgets('with the group the bar comes after the page', (tester) async {
      expect(await stops(tester, group: true), [
        'Row 28',
        'Row 29',
        'Row 30',
        ..._names,
      ]);
    });
  });
}
