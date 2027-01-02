import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/s07_landmarks_regions/examples.dart';
import 'package:flutter_a11y_techniques/techniques/s07_landmarks_regions/s07_landmarks_regions.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for S07 Landmarks and regions (docs/specs/S07-landmarks-regions.md,
/// section 6). Each example is a button that opens a page; these tests open
/// it and read the landmarks, what is in each, and what a screen reader
/// comes to.
final _open = exampleOpener(s07LandmarksRegions);

const _good = ['good-page', 'good-named-regions', 'good-form'];
const _bad = [
  'bad-no-landmarks',
  'bad-main-round-all',
  'bad-same-name',
  'bad-form-no-name',
];
const _all = [..._good, ..._bad];

/// The title of the page each example opens.
String _titleOf(String slug) => switch (slug) {
  'good-page' || 'bad-no-landmarks' || 'bad-main-round-all' => 'Fern Library',
  'good-named-regions' || 'bad-same-name' => 'Visit us',
  _ => 'Suggestions',
};

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

/// The page's title, on the page and not in what it covers.
Finder _title(String title) =>
    find.descendant(of: find.byType(AppBar), matching: find.text(title));

Future<void> _openPage(WidgetTester tester, String slug) async {
  await tester.ensureVisible(byId('s07-$slug-open'));
  await tester.pumpAndSettle();
  await tester.tap(byId('s07-$slug-open'));
  await tester.pumpAndSettle();
  expect(_title(_titleOf(slug)), findsOneWidget, reason: '$slug opened');
}

/// What the web engine makes of a node with the header flag and no role: a
/// heading if it has a level, or a name and nothing in it, and otherwise a
/// `<header>` element, the banner (`isHeading` and the choice of role in the
/// engine's semantics.dart; FL-900). Null without the flag.
///
/// That a node is not a link, a button, a scroll view or a route, which come
/// before the header there, is not looked at: none here is.
String? _headerIs(SemanticsNode node) {
  final d = node.getSemanticsData();
  if (!d.flagsCollection.isHeader || d.role != SemanticsRole.none) return null;
  final isHeading =
      d.headingLevel > 0 || d.label.isNotEmpty && !node.hasChildren;
  return isHeading ? 'heading' : 'header';
}

/// One node as a line: its role, or `[header]` where the web engine makes a
/// `<header>` of it, its name, and whether it is a button, a text field or a
/// heading.
String _line(SemanticsNode node) {
  final d = node.getSemanticsData();
  final flags = d.flagsCollection;
  final name = (d.label.isEmpty ? d.tooltip : d.label).replaceAll('\n', ' / ');
  return [
    if (_headerIs(node) == 'header') '[header]',
    if (d.role != SemanticsRole.none) '[${d.role.name}]',
    if (name.isNotEmpty) name,
    if (flags.isButton) 'button',
    if (flags.isTextField) 'field',
    if (d.headingLevel > 0) 'heading ${d.headingLevel}',
  ].join(' ');
}

/// Every node that has something to say, in the order it is read, two spaces
/// deeper than the nearest such node it is in.
List<String> _tree(WidgetTester tester) {
  final out = <String>[];
  void add(SemanticsNode node, int depth) {
    if (node.isMergedIntoParent) return;
    final line = _line(node);
    if (line.isNotEmpty) out.add('${'  ' * depth}$line');
    for (final child in node.debugListChildrenInOrder(
      DebugSemanticsDumpOrder.traversalOrder,
    )) {
      add(child, line.isEmpty ? depth : depth + 1);
    }
  }

  add(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
    0,
  );
  return out;
}

/// The landmark a node is, the banner by [_headerIs], or null.
String? _landmarkOf(SemanticsNode node) =>
    switch (node.getSemanticsData().role) {
      SemanticsRole.main ||
      SemanticsRole.navigation ||
      SemanticsRole.complementary ||
      SemanticsRole.contentInfo ||
      SemanticsRole.region ||
      SemanticsRole.form => node.getSemanticsData().role.name,
      _ => _headerIs(node) == 'header' ? 'banner' : null,
    };

/// Each landmark that the APG wants at the top level and that is in another,
/// as "main in form".
List<String> _nested(WidgetTester tester) {
  final out = <String>[];
  void visit(SemanticsNode node, List<String> round) {
    final landmark = _landmarkOf(node);
    if (const {
      'main',
      'complementary',
      'contentInfo',
      'banner',
    }.contains(landmark)) {
      out.addAll([for (final other in round) '$landmark in $other']);
    }
    node.visitChildren((child) {
      visit(child, [...round, ?landmark]);
      return true;
    });
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
    [],
  );
  return out;
}

/// What a screen reader comes to, in its order.
List<String> _reading(WidgetTester tester) => [
  for (final n in tester.semantics.simulatedAccessibilityTraversal()) _line(n),
];

List<String> _in(String landmark, List<String> lines) => [
  landmark,
  for (final line in lines) '  $line',
];

const _navigation = ['Events button', 'Contact button'];
const _books = [
  'New books heading 2',
  'Three new books came in this week.',
  'Reserve a book button',
  'Reserved: 0',
];
const _hours = ['Opening hours heading 2', 'Monday to Friday, 9 to 5.'];
const _way = ['Getting here heading 2', 'Bus 12 stops at the door.'];
const _footer = 'Fern Library, founded in 1921.';
const _form = [
  'Suggest a book heading 2',
  'Title field',
  'Author field',
  'Send button',
  'Sent: 0',
];

/// The page of each example: its whole tree.
List<String> _expected(String slug) {
  final bar = ['Back button', '${_titleOf(slug)} heading 1'];
  final top = _in('[header]', bar);
  return switch (slug) {
    'good-page' => [
      ...top,
      ..._in('[navigation]', _navigation),
      ..._in('[main]', _books),
      ..._in('[complementary]', _hours),
      ..._in('[contentInfo]', [_footer]),
    ],
    // The defect: the same lines, in no landmark.
    'bad-no-landmarks' => [
      ...bar,
      ..._navigation,
      ..._books,
      ..._hours,
      _footer,
    ],
    // The defect: the app bar and the navigation are in the main landmark.
    // There a header is no banner (the web spec).
    'bad-main-round-all' => _in('[main]', [
      ...top,
      ..._in('[navigation]', _navigation),
      ..._books,
    ]),
    'good-named-regions' => [
      ...top,
      ..._in('[main]', [
        ..._in('[region] Opening hours', _hours),
        ..._in('[region] Getting here', _way),
      ]),
    ],
    // The defect: one name for both.
    'bad-same-name' => [
      ...top,
      ..._in('[main]', [
        ..._in('[region] Details', _hours),
        ..._in('[region] Details', _way),
      ]),
    ],
    'good-form' => [
      ...top,
      ..._in('[main]', _in('[form] Suggest a book', _form)),
    ],
    // The defect: the form has no name.
    _ => [...top, ..._in('[main]', _in('[form]', _form))],
  };
}

/// The words under the control that has keyboard focus.
String _focus() {
  final context = FocusManager.instance.primaryFocus?.context;
  if (context == null) return 'nothing';
  if (context.findAncestorWidgetOfExactType<TextField>() case final field?) {
    return field.decoration!.labelText!;
  }
  final out = <String>[];
  void visit(Element e) {
    if (e.widget case Text(:final data?)) out.add(data);
    e.visitChildren(visit);
  }

  (context as Element).visitChildren(visit);
  return out.isEmpty ? 'Back' : out.join(' ');
}

Future<List<String>> _tabs(WidgetTester tester, int n) async {
  final out = <String>[];
  for (var i = 0; i < n; i++) {
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pumpAndSettle();
    out.add(_focus());
  }
  return out;
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(s07LandmarksRegions.examples.map((e) => e.slug), _all);
    expect([
      for (final e in s07LandmarksRegions.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect(
      s07LandmarksRegions.examples.where((e) => e.isCustomSolution),
      isEmpty,
    );
  });

  // For every example, good and bad: a bad one's defect is its one fault.
  group('every example', () {
    for (final slug in _all) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug: the example and its page meet the guidelines '
            '(${brightness.name})', (tester) async {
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
          await _openPage(tester, slug);
          await check();
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen nothing '
          'overflows and the reading order stays', (tester) async {
        final handle = tester.ensureSemantics();
        // Tall enough for the whole page at 200%, so that every stop is in
        // the reading order both times.
        tester.view.physicalSize = const Size(320, 2000);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug);
        await _openPage(tester, slug);
        final order = _reading(tester);
        double heading() =>
            tester.getSize(find.byType(SectionHeading).first).height;
        final small = heading();

        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug, textScale: 2);
        await _openPage(tester, slug);
        expect(tester.takeException(), isNull);
        expect(_reading(tester), order);

        await tester.pumpWidget(const SizedBox());
        tester.view.physicalSize = const Size(320, 640);
        await _open(tester, slug, textScale: 2);
        await _openPage(tester, slug);
        expect(tester.takeException(), isNull);
        // The control: the text did grow.
        expect(heading(), greaterThan(small * 1.5));
        handle.dispose();
      });
    }
  });

  testWidgets(
    'each page fits on CI\'s Android screen, where a node out of view '
    'is not in the tree',
    (tester) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      const bars = FakeViewPadding(top: 24, bottom: 48);
      tester.view.padding = bars;
      tester.view.viewPadding = bars;
      addTearDown(tester.view.reset);
      for (final slug in _all) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openPage(tester, slug);
        final scroll = tester.state<ScrollableState>(
          find
              .descendant(
                of: find.byType(SitePage),
                matching: find.byType(Scrollable),
              )
              .first,
        );
        expect(scroll.position.maxScrollExtent, 0, reason: slug);
      }
    },
  );

  for (final slug in _all) {
    testWidgets('$slug: the last line scrolls clear of the system bars, at '
        'the foot and at the sides', (tester) async {
      tester.view.physicalSize = const Size(480, 240);
      tester.view.devicePixelRatio = 1;
      const bars = FakeViewPadding(top: 24, bottom: 48, left: 40, right: 32);
      tester.view.padding = bars;
      tester.view.viewPadding = bars;
      addTearDown(tester.view.reset);
      await _open(tester, slug);
      await _openPage(tester, slug);
      final onPage = find.byType(SitePage);
      final scroll = tester.state<ScrollableState>(
        find.descendant(of: onPage, matching: find.byType(Scrollable)).first,
      );
      // The control: the page is longer than the screen.
      expect(scroll.position.maxScrollExtent, greaterThan(0));
      scroll.position.jumpTo(scroll.position.maxScrollExtent);
      await tester.pumpAndSettle();
      const safe = Rect.fromLTRB(40, 24, 480 - 32, 240 - 48);
      final texts = find.descendant(
        of: find.descendant(of: onPage, matching: find.byType(Band)),
        matching: find.byType(Text),
      );
      final last = tester.getRect(texts.last);
      expect(last.bottom, lessThanOrEqualTo(safe.bottom));
      expect(last.top, greaterThanOrEqualTo(safe.top));
      for (final e in texts.evaluate()) {
        final rect = tester.getRect(find.byWidget(e.widget));
        expect(rect.left, greaterThanOrEqualTo(safe.left));
        expect(rect.right, lessThanOrEqualTo(safe.right));
      }
    });

    testWidgets('$slug: the page gives the browser its title, and so does '
        'each page opened from it (S06)', (tester) async {
      final sent = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        (call) async {
          if (call.method == 'SystemChrome.setApplicationSwitcherDescription') {
            sent.add((call.arguments as Map)['label'] as String);
          }
          return null;
        },
      );
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
          SystemChannels.platform,
          null,
        ),
      );
      await _open(tester, slug);
      sent.clear();
      await _openPage(tester, slug);
      expect(sent, [_titleOf(slug)]);
      if (_titleOf(slug) != 'Fern Library') return;
      for (final name in ['Events', 'Contact']) {
        sent.clear();
        await tester.tap(byId('s07-$slug-${name.toLowerCase()}'));
        await tester.pumpAndSettle();
        expect(sent, [name]);
        await tester.tap(find.byType(BackButton));
        await tester.pumpAndSettle();
        // Back sends nothing, so the browser keeps the closed page's title
        // (FL-300).
        expect(sent, [name]);
      }
    });
  }

  group('the landmarks', () {
    // R5 by a check of our own: Flutter's does not know a form or a banner.
    testWidgets('a main, complementary or content info landmark and the banner '
        'are in no other landmark, but in bad-main-round-all', (tester) async {
      final handle = tester.ensureSemantics();
      final found = <String, List<String>>{};
      for (final slug in _all) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openPage(tester, slug);
        found[slug] = _nested(tester);
      }
      expect(found, {
        for (final slug in _all)
          slug: slug == 'bad-main-round-all' ? ['banner in main'] : isEmpty,
      });
      // The control: it does see one in a form and one in a banner.
      await tester.pumpWidget(
        MaterialApp(
          home: landmark(
            SemanticsRole.form,
            label: 'A',
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              header: true,
              child: landmark(SemanticsRole.main, child: const Text('In it')),
            ),
          ),
        ),
      );
      expect(_nested(tester), [
        'banner in form',
        'main in form',
        'main in banner',
      ]);
      handle.dispose();
    });

    for (final slug in _all) {
      testWidgets('$slug: the whole page, each landmark with what is in it', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openPage(tester, slug);
        expect(tester.takeException(), isNull);
        expect(_tree(tester), _expected(slug));
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('a landmark with no name is no stop, and one with a name is a '
        'stop of its own that says the name (FL-320)', (tester) async {
      final handle = tester.ensureSemantics();
      Future<List<String>> reading(String slug) async {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openPage(tester, slug);
        return _reading(tester);
      }

      // So on Android and iOS, where the role says nothing, the page is read
      // the same with landmarks and without.
      expect(await reading('good-page'), await reading('bad-no-landmarks'));
      expect(await reading('good-named-regions'), [
        'Back button',
        'Visit us heading 1',
        '[region] Opening hours',
        ..._hours,
        '[region] Getting here',
        ..._way,
      ]);
      expect(await reading('bad-same-name'), [
        'Back button',
        'Visit us heading 1',
        '[region] Details',
        ..._hours,
        '[region] Details',
        ..._way,
      ]);
      final form = ['Back button', 'Suggestions heading 1', ..._form];
      expect(await reading('bad-form-no-name'), form);
      expect(await reading('good-form'), [
        ...form.take(2),
        '[form] Suggest a book',
        ..._form,
      ]);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('a region and a form are named by the words of the heading '
        'they begin with', (tester) async {
      final handle = tester.ensureSemantics();
      for (final slug in ['good-named-regions', 'good-form']) {
        await tester.pumpWidget(const SizedBox());
        await _open(tester, slug);
        await _openPage(tester, slug);
        final lines = _tree(tester).map((l) => l.trim()).toList();
        final named = [
          for (final (i, line) in lines.indexed)
            if (RegExp(r'^\[(region|form)\] (.+)$').firstMatch(line)?.group(2)
                case final name?)
              (name, lines[i + 1]),
        ];
        expect(named, isNotEmpty);
        for (final (name, next) in named) {
          expect(next, '$name heading 2', reason: slug);
        }
      }
      handle.dispose();
    });
  });

  group('the pages work', () {
    for (final slug in [
      'good-page',
      'bad-no-landmarks',
      'bad-main-round-all',
    ]) {
      testWidgets('$slug: the navigation opens a page with a main landmark of '
          'its own, and Back returns', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _openPage(tester, slug);
        for (final name in ['Events', 'Contact']) {
          await tester.tap(byId('s07-$slug-${name.toLowerCase()}'));
          // Each frame of the change: two main landmarks at once, one of them
          // with no name, would fail the framework's own check.
          for (var i = 0; i < 40; i++) {
            await tester.pump(const Duration(milliseconds: 16));
            expect(tester.takeException(), isNull, reason: '$name, frame $i');
          }
          await tester.pumpAndSettle();
          expect(_tree(tester), [
            ..._in('[header]', ['Back button', '$name heading 1']),
            '[main]',
            '  The page $name.',
          ]);
          await tester.tap(find.byType(BackButton));
          await tester.pumpAndSettle();
          expect(_title('Fern Library'), findsOneWidget);
        }
        handle.dispose();
      });
    }

    for (final slug in _all.where((s) => _titleOf(s) != 'Visit us')) {
      testWidgets('$slug: Tab stops on each control, in order, and on no '
          'landmark; Enter and Space press the last', (tester) async {
        await _open(tester, slug);
        await _openPage(tester, slug);
        final (stops, count) = _titleOf(slug) == 'Suggestions'
            ? (['Back', 'Title', 'Author', 'Send'], 'Sent')
            : (['Back', 'Events', 'Contact', 'Reserve a book'], 'Reserved');
        expect(await _tabs(tester, stops.length + 1), [...stops, 'Back']);
        expect((await _tabs(tester, stops.length - 1)).last, stops.last);
        for (final (i, key) in [
          LogicalKeyboardKey.enter,
          LogicalKeyboardKey.space,
        ].indexed) {
          await tester.sendKeyEvent(key);
          await tester.pumpAndSettle();
          expect(find.text('$count: ${i + 1}'), findsOneWidget);
        }
      }, variant: _platforms);
    }

    testWidgets('a navigation button with keyboard focus has a line in the '
        'text colour round it, and none without', (tester) async {
      await _open(tester, 'good-page');
      await _openPage(tester, 'good-page');
      BorderSide side() =>
          (tester
                      .widget<Material>(
                        find.descendant(
                          of: byId('s07-good-page-events'),
                          matching: find.byType(Material),
                        ),
                      )
                      .shape!
                  as OutlinedBorder)
              .side;
      final colors = Theme.of(tester.element(find.text('Events'))).colorScheme;
      expect(side(), BorderSide.none);
      expect((await _tabs(tester, 2)).last, 'Events');
      expect(side(), BorderSide(color: colors.onSurface, width: 2));
    });
  });

  group('the SDK alone', () {
    Future<void> show(WidgetTester tester, Widget child) => tester.pumpWidget(
      MaterialApp(
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );

    const landmarks = {
      SemanticsRole.main,
      SemanticsRole.navigation,
      SemanticsRole.complementary,
      SemanticsRole.contentInfo,
      SemanticsRole.region,
      SemanticsRole.form,
    };

    test('SemanticsRole has a role for six of the eight landmarks: none is '
        'called a banner, a header or a search (FL-900)', () {
      // Written to fail when Flutter adds one.
      expect(SemanticsRole.values, containsAll(landmarks));
      expect(
        SemanticsRole.values.where(
          (r) => RegExp(
            'banner|search|header',
            caseSensitive: false,
          ).hasMatch(r.name),
        ),
        [SemanticsRole.columnHeader],
      );
    });

    // The bars that set the header flag on their title, and what the web
    // engine makes of it. The probe has the same bars in Chromium
    // (docs/evidence/probes/s07/web-banner.txt, q17 to q36 and q47).
    Widget row(String text) => Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(text),
        TextButton(onPressed: () {}, child: const Text('Change')),
      ],
    );
    Widget sliver(Widget bar) =>
        Scaffold(body: CustomScrollView(slivers: [bar]));
    Widget cupertino(ObstructingPreferredSizeWidget bar) =>
        CupertinoPageScaffold(navigationBar: bar, child: const SizedBox());
    Widget flexible(Widget title) => sliver(
      SliverAppBar(
        expandedHeight: 160,
        flexibleSpace: FlexibleSpaceBar(title: title),
      ),
    );
    const text = Text('In it');
    const twoTexts = Column(children: [text, Text('Under it')]);
    final bars = <String, (Widget, String)>{
      'AppBar, a text': (Scaffold(appBar: AppBar(title: text)), 'heading'),
      'AppBar, two texts': (
        Scaffold(appBar: AppBar(toolbarHeight: 80, title: twoTexts)),
        'heading',
      ),
      'AppBar, a text and a button': (
        Scaffold(appBar: AppBar(title: row('In it'))),
        'header',
      ),
      // What the doc says to do: a text with a level, the button beside it.
      'AppBar, a text with a level, a button in actions': (
        Scaffold(
          appBar: AppBar(
            title: Semantics(headingLevel: 1, child: text),
            actions: [TextButton(onPressed: () {}, child: const Text('Edit'))],
          ),
        ),
        'heading',
      ),
      'CupertinoNavigationBar, a text with a level, a button in trailing': (
        cupertino(
          CupertinoNavigationBar(
            middle: Semantics(headingLevel: 1, child: text),
            trailing: TextButton(onPressed: () {}, child: const Text('Edit')),
          ),
        ),
        'heading',
      ),
      'AppBar, a button': (
        Scaffold(
          appBar: AppBar(
            title: TextButton(onPressed: () {}, child: text),
          ),
        ),
        'header',
      ),
      'SliverAppBar, a text': (
        sliver(const SliverAppBar(title: text)),
        'heading',
      ),
      'SliverAppBar, a text and a button': (
        sliver(SliverAppBar(title: row('In it'))),
        'header',
      ),
      // Open, its title is a plain text under an empty header.
      'SliverAppBar.medium, a text': (
        sliver(const SliverAppBar.medium(title: text)),
        'header',
      ),
      'SliverAppBar.large, a text': (
        sliver(const SliverAppBar.large(title: text)),
        'header',
      ),
      'flexibleSpace, a text': (flexible(text), 'heading'),
      'flexibleSpace, a text and a button': (flexible(row('In it')), 'header'),
      'CupertinoNavigationBar, a text': (
        cupertino(const CupertinoNavigationBar(middle: text)),
        'heading',
      ),
      'CupertinoNavigationBar, a text and a button': (
        cupertino(CupertinoNavigationBar(middle: row('In it'))),
        'header',
      ),
      'CupertinoNavigationBar.large, a text': (
        cupertino(const CupertinoNavigationBar.large(largeTitle: text)),
        'heading',
      ),
      'CupertinoNavigationBar.large, a text and a button': (
        cupertino(CupertinoNavigationBar.large(largeTitle: row('In it'))),
        'header',
      ),
      'CupertinoSliverNavigationBar, a text': (
        sliver(const CupertinoSliverNavigationBar(largeTitle: text)),
        'heading',
      ),
      'CupertinoSliverNavigationBar, a text and a button': (
        sliver(CupertinoSliverNavigationBar(largeTitle: row('In it'))),
        'header',
      ),
    };
    for (final MapEntry(key: what, value: (app, expected)) in bars.entries) {
      testWidgets('$what: on the web its title is a $expected (FL-902)', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await tester.pumpWidget(MaterialApp(home: app));
        await tester.pumpAndSettle();
        final found = <String>[];
        final roles = <SemanticsRole>{};
        void visit(SemanticsNode node) {
          if (node.isMergedIntoParent) return;
          if (_headerIs(node) case final what?) found.add(what);
          roles.add(node.getSemanticsData().role);
          node.visitChildren((child) {
            visit(child);
            return true;
          });
        }

        visit(
          tester
              .binding
              .renderViews
              .first
              .owner!
              .semanticsOwner!
              .rootSemanticsNode!,
        );
        expect(found, [expected]);
        expect(roles.intersection(landmarks), isEmpty);
        handle.dispose();
      }, variant: _platforms);
    }

    // FL-902's workaround, and the two layouts it is there to avoid. All have
    // one heading and no landmark: what tells them apart is where the button
    // is, and whether it is one.
    final edit = <String, (Widget Function(Widget button), List<String>)>{
      'AppBar, the button in actions': (
        (button) => Scaffold(
          appBar: AppBar(
            title: Semantics(headingLevel: 1, child: text),
            actions: [button],
          ),
        ),
        ['In it heading 1', 'Edit button'],
      ),
      'CupertinoNavigationBar, the button in trailing': (
        (button) => cupertino(
          CupertinoNavigationBar(
            middle: Semantics(headingLevel: 1, child: text),
            trailing: button,
          ),
        ),
        ['In it heading 1', 'Edit button'],
      ),
      'AppBar, the button in the title (q21)': (
        (button) => Scaffold(
          appBar: AppBar(
            title: Row(
              children: [
                Semantics(headingLevel: 1, child: text),
                button,
              ],
            ),
          ),
        ),
        ['In it heading 1', '  Edit button'],
      ),
      'CupertinoNavigationBar, the button in middle (q51)': (
        (button) => cupertino(
          CupertinoNavigationBar(
            middle: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Semantics(headingLevel: 1, child: text),
                button,
              ],
            ),
          ),
        ),
        ['In it heading 1', '  Edit button'],
      ),
    };
    for (final MapEntry(key: what, value: (build, expected)) in edit.entries) {
      testWidgets('a title with a level and a button, $what: the button is '
          '${expected.last.startsWith(' ') ? 'inside' : 'beside'} the heading '
          '(FL-902)', (tester) async {
        final handle = tester.ensureSemantics();
        var edited = 0;
        await tester.pumpWidget(
          MaterialApp(
            home: build(
              TextButton(onPressed: () => edited++, child: const Text('Edit')),
            ),
          ),
        );
        await tester.pumpAndSettle();
        expect(_tree(tester), expected);
        tester.semantics.tap(find.semantics.byLabel('Edit'));
        expect(edited, 1);
        handle.dispose();
      }, variant: _platforms);
    }

    testWidgets('BottomAppBar and the search widgets have neither a landmark '
        'role nor the header flag (FL-900)', (tester) async {
      final handle = tester.ensureSemantics();
      for (final (what, app) in [
        (
          'BottomAppBar',
          const Scaffold(bottomNavigationBar: BottomAppBar(child: text)),
        ),
        ('SearchBar', const Scaffold(body: SearchBar(hintText: 'In it'))),
        (
          'SearchAnchor.bar',
          Scaffold(
            body: SearchAnchor.bar(
              barHintText: 'In it',
              suggestionsBuilder: (_, _) => const [],
            ),
          ),
        ),
        (
          'CupertinoSearchTextField',
          const CupertinoPageScaffold(
            child: SafeArea(child: CupertinoSearchTextField()),
          ),
        ),
      ]) {
        await tester.pumpWidget(MaterialApp(key: ValueKey(what), home: app));
        await tester.pumpAndSettle();
        final nodes = semanticsNodes(tester);
        // The control: the widget is in the tree.
        expect(
          nodes.where((d) => d.label.isNotEmpty || d.hint.isNotEmpty),
          isNotEmpty,
          reason: what,
        );
        expect(
          nodes.where(
            (d) => landmarks.contains(d.role) || d.flagsCollection.isHeader,
          ),
          isEmpty,
          reason: what,
        );
      }
      handle.dispose();
    });

    testWidgets('the two pickers that hold a Form give it no name (FL-901)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      for (final (what, picker, forms) in [
        (
          'date, input',
          DatePickerDialog(
            firstDate: DateTime(2026),
            lastDate: DateTime(2028),
            initialEntryMode: DatePickerEntryMode.input,
          ),
          ['[form]'],
        ),
        (
          'date, calendar',
          DatePickerDialog(firstDate: DateTime(2026), lastDate: DateTime(2028)),
          <String>[],
        ),
        (
          'time, dial',
          const TimePickerDialog(initialTime: TimeOfDay(hour: 9, minute: 0)),
          ['[form]'],
        ),
        (
          'time, input',
          const TimePickerDialog(
            initialTime: TimeOfDay(hour: 9, minute: 0),
            initialEntryMode: TimePickerEntryMode.input,
          ),
          ['[form]'],
        ),
      ]) {
        await tester.pumpWidget(MaterialApp(key: ValueKey(what), home: picker));
        await tester.pumpAndSettle();
        expect(
          _tree(tester).map((l) => l.trim()).where((l) => l.contains('[form]')),
          forms,
          reason: what,
        );
      }
      handle.dispose();
    });

    testWidgets('Form has the form role and no name, and a name given round '
        'it lands on another node (FL-901)', (tester) async {
      final handle = tester.ensureSemantics();
      const field = TextField(decoration: InputDecoration(labelText: 'Title'));
      await show(tester, const Form(child: field));
      expect(_tree(tester), ['[form]', '  Title field']);
      await show(
        tester,
        Semantics(
          label: 'Suggest a book',
          child: const Form(child: field),
        ),
      );
      expect(_tree(tester), ['Suggest a book', '  [form]', '    Title field']);
      await show(
        tester,
        landmark(
          SemanticsRole.form,
          label: 'Suggest a book',
          child: const Form(child: field),
        ),
      );
      expect(_tree(tester), [
        '[form] Suggest a book',
        '  [form]',
        '    Title field',
      ]);
      handle.dispose();
    });

    testWidgets('without explicitChildNodes the texts of a section become the '
        'landmark\'s name, and it is empty (FL-019)', (tester) async {
      final handle = tester.ensureSemantics();
      const texts = Column(children: [Text('One'), Text('Two')]);
      await show(tester, Semantics(role: SemanticsRole.main, child: texts));
      expect(_tree(tester), ['[main] One / Two']);
      await show(tester, landmark(SemanticsRole.main, child: texts));
      expect(_tree(tester), ['[main]', '  One', '  Two']);
      handle.dispose();
    });

    testWidgets('the framework\'s own checks: what they refuse, and what '
        'they let pass', (tester) async {
      final handle = tester.ensureSemantics();
      Future<Object?> shown(Widget child) async {
        await tester.pumpWidget(const SizedBox());
        await show(tester, child);
        return tester.takeException();
      }

      const text = Text('In it');
      Matcher says(String words) => isA<FlutterError>().having(
        (e) => e.toString(),
        'words',
        contains(words),
      );

      expect(
        await shown(landmark(SemanticsRole.region, child: text)),
        says('A region role should include a label'),
      );
      // So bad-main-round-all has no side section and no footer. The check
      // looks for five roles above these three. A form and a banner are
      // landmarks too, and it does not know them.
      for (final role in [
        SemanticsRole.main,
        SemanticsRole.complementary,
        SemanticsRole.contentInfo,
      ]) {
        final inner = landmark(role, label: 'B', child: text);
        for (final outer in landmarks) {
          expect(
            await shown(landmark(outer, label: 'A', child: inner)),
            outer == SemanticsRole.form
                ? isNull
                : says('should not contained within any other landmark roles'),
            reason: '${role.name} in ${outer.name}',
          );
        }
        expect(
          await shown(
            Semantics(
              container: true,
              explicitChildNodes: true,
              header: true,
              child: inner,
            ),
          ),
          isNull,
          reason: '${role.name} in a banner',
        );
      }
      // Nor does it look above a banner.
      expect(
        await shown(
          landmark(
            SemanticsRole.main,
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              header: true,
              child: text,
            ),
          ),
        ),
        isNull,
      );
      Widget two(SemanticsRole role, String? a, String? b) => Column(
        children: [
          landmark(role, label: a, child: text),
          landmark(role, label: b, child: text),
        ],
      );
      for (final role in landmarks.difference({
        SemanticsRole.region,
        SemanticsRole.form,
      })) {
        expect(
          await shown(two(role, null, 'B')),
          says('should have a unique label'),
          reason: role.name,
        );
      }
      // Not caught: bad-same-name, and a form with no name.
      for (final role in landmarks) {
        expect(await shown(two(role, 'A', 'A')), isNull, reason: role.name);
      }
      expect(await shown(two(SemanticsRole.form, null, null)), isNull);
      handle.dispose();
    });
  });
}
