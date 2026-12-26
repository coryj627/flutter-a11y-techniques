import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c07_tabs/c07_tabs.dart';
import 'package:flutter_a11y_techniques/techniques/c07_tabs/examples.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C07 Tabs (docs/specs/C07-tabs.md).
///
/// The tabs of a `TabBar` and of a `CupertinoTabBar`, and the panels, are
/// found by their names: an identifier inside a tab is a node of its own,
/// which turns the order of the tab's name round ("Tab 1 of 3", then
/// "Overview"), and one round a panel's content parts the content from the
/// panel's node (FL-007).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus.
///
/// The widget tests run as Android and as iOS. What the web makes of the
/// same tree is in web_tests/c07_tabs.spec.js.
final _open = exampleOpener(c07Tabs);

const _good = ['good-material', 'good-scrollable-icons'];
const _bad = [
  'bad-no-selected-state',
  'bad-panel-merged',
  'bad-cupertino-tab-bar',
];
const _all = [..._good, ..._bad];

/// The examples whose tabs are a `TabBar`.
const _tabBars = ['good-material', 'good-scrollable-icons', 'bad-panel-merged'];

/// The examples whose panels are in a `TabBarView`, which gives the open one
/// the tab panel role.
const _tabViews = [..._tabBars, 'bad-no-selected-state'];

List<Section> _sections(String slug) => slug == 'good-scrollable-icons'
    ? const [overview, messages, activity, files, people]
    : const [overview, activity, files];

/// The name the app gives a tab: Messages says what its badge counts.
String _name(Section s) => s == messages ? 'Messages, 3 new' : s.name;

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c07-$slug-$part';

SemanticsNode _node(bool Function(SemanticsData d) match) => find.semantics
    .byPredicate((n) => !n.isMergedIntoParent && match(n.getSemanticsData()))
    .evaluate()
    .single;

SemanticsNode _tab(String slug, Section s) => switch (slug) {
  'bad-no-selected-state' => nodeById(_id(slug, s.id)).evaluate().single,
  'bad-cupertino-tab-bar' => _node(
    (d) => d.label == s.name && d.hint.startsWith('Tab '),
  ),
  _ => _node(
    (d) => d.role == SemanticsRole.tab && d.label.startsWith(_name(s)),
  ),
};

/// What a pointer taps for the tab of [s].
Finder _tappable(String slug, Section s) =>
    slug == 'good-scrollable-icons' ? find.byIcon(s.icon) : find.text(s.name);

Future<void> _semanticsTap(WidgetTester tester, SemanticsNode node) async {
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    node.id,
    SemanticsAction.tap,
  );
  await tester.pumpAndSettle();
}

String _showing(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'showing')),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// Where keyboard focus is: 'back', a section's id, 'action' (the panel's
/// button), or 'none'.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isEmpty) return 'none';
  final node = focused.single;
  if (node.tooltip == 'Back') return 'back';
  for (final s in _sections(slug)) {
    if (node.label.startsWith('${_name(s)}\nTab ')) return s.id;
  }
  final prefix = _id(slug, '');
  if (node.identifier.startsWith(prefix)) {
    return node.identifier.substring(prefix.length);
  }
  return 'other: ${node.identifier} ${node.label} ${node.tooltip}';
}

Future<List<String>> _keys(
  WidgetTester tester,
  String slug,
  LogicalKeyboardKey key, [
  int n = 1,
]) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await tester.sendKeyEvent(key);
    await tester.pumpAndSettle();
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// The nodes inside [node], in order, those merged into another left out,
/// those that hold nothing of their own left out.
List<SemanticsData> _inside(SemanticsNode node) {
  final found = <SemanticsData>[];
  void visit(SemanticsNode n) {
    n.visitChildren((c) {
      if (!c.isMergedIntoParent) {
        final d = c.getSemanticsData();
        if (d.label.isNotEmpty) found.add(d);
      }
      visit(c);
      return true;
    });
  }

  visit(node);
  return found;
}

/// The one panel on the screen: the tab panel's node in a `TabBarView`, or
/// else the node named by the open section.
SemanticsNode _panel(String slug, Section s) => _tabViews.contains(slug)
    ? _node((d) => d.role == SemanticsRole.tabPanel)
    : _node(
        (d) =>
            d.label == s.name && d.hint.isEmpty && !d.flagsCollection.isButton,
      );

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c07Tabs.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c07Tabs.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect([
      for (final e in c07Tabs.examples)
        if (e.isCustomSolution) e.slug,
    ], isEmpty);
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a phone nothing overflows, and '
          'every tab opens', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        final handle = tester.ensureSemantics();
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        for (final s in _sections(slug).reversed) {
          await _semanticsTap(tester, _tab(slug, s));
          expect(_showing(tester, slug), 'Showing: ${s.name}');
          expect(tester.takeException(), isNull);
        }
        handle.dispose();
      });
    }

    // Each tab is as wide as its text, in a bar that scrolls: the text is
    // laid out whole, on one line.
    testWidgets('good-material: no tab cuts its text at 200% text', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await _open(tester, 'good-material', textScale: 2);
      for (final s in _sections('good-material')) {
        final text = find.text(s.name);
        final tab = find.ancestor(of: text, matching: find.byType(Tab));
        expect(
          tester.getSize(text).height,
          lessThanOrEqualTo(tester.getSize(tab).height),
          reason: s.name,
        );
        final paragraph = tester.renderObject<RenderBox>(text);
        expect(
          paragraph.size.width,
          greaterThanOrEqualTo(paragraph.getMaxIntrinsicWidth(double.infinity)),
          reason: s.name,
        );
      }
    });
  });

  group("every example: a tap and the screen reader's tap open a panel", () {
    for (final slug in _all) {
      testWidgets(slug, (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(_showing(tester, slug), 'Showing: Overview');
        for (final s in _sections(slug)) {
          await _semanticsTap(tester, _tab(slug, s));
          expect(_showing(tester, slug), 'Showing: ${s.name}');
          // One panel, the open one's.
          expect(find.text(s.texts.$1), findsOneWidget);
          for (final other in _sections(slug)) {
            if (other != s) expect(find.text(other.texts.$1), findsNothing);
          }
        }
        final first = _sections(slug).first;
        await tester.ensureVisible(_tappable(slug, first));
        await tester.pumpAndSettle();
        await tester.tap(_tappable(slug, first));
        await tester.pumpAndSettle();
        expect(_showing(tester, slug), 'Showing: Overview');
        await tester.tap(find.text('Follow Fern'));
        await tester.pumpAndSettle();
        expect(countOf(tester, _id(slug, 'count')), 1);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('each tab: its name, role and state (4.1.2)', () {
    for (final slug in _tabBars) {
      // The tab role and "Tab 1 of 3" in the name. No button flag: on Android
      // and iOS, where the tab role gives nothing, a tab has no role at all
      // (FL-850). Written to fail when Flutter gives it one.
      testWidgets('$slug: each tab has its name, the tab role and its '
          'selected state, and is no button', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final sections = _sections(slug);
        for (final open in [sections[0], sections[1]]) {
          await _semanticsTap(tester, _tab(slug, open));
          for (final (i, s) in sections.indexed) {
            final d = _tab(slug, s).getSemanticsData();
            expect(d.label, '${_name(s)}\nTab ${i + 1} of ${sections.length}');
            expect(d.value, isEmpty);
            expect(d.role, SemanticsRole.tab);
            expect(d.flagsCollection.isButton, isFalse);
            expect(
              d.flagsCollection.isSelected,
              s == open ? Tristate.isTrue : Tristate.isFalse,
              reason: s.name,
            );
            expect(d.controlsNodes, isNull, reason: 'aria-controls (R6)');
          }
        }
        handle.dispose();
      }, variant: _platforms);

      // The tab list has no name (FL-851); the container round it and the
      // visible label has.
      testWidgets('$slug: a group named "Project Fern" holds an unnamed tab '
          'list, which holds the tabs', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final group = find.semantics
            .byPredicate((n) => n.getSemanticsData().label == 'Project Fern')
            .evaluate()
            .single;
        final bar = _tab(slug, overview).parent!;
        expect(bar.getSemanticsData().role, SemanticsRole.tabBar);
        expect(bar.getSemanticsData().label, isEmpty);
        expect(_inside(bar).map((d) => d.label.split('\n').first), [
          for (final s in _sections(slug)) _name(s),
        ]);
        expect(_inside(group).map((d) => d.label.split('\n').first), [
          for (final s in _sections(slug)) _name(s),
        ]);
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect of bad-no-selected-state. Written to fail when a button
    // gets a selected state.
    testWidgets('bad-no-selected-state: no button says whether it is the '
        'open one', (tester) async {
      const slug = 'bad-no-selected-state';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final s in _sections(slug)) {
        final d = _tab(slug, s).getSemanticsData();
        expect(d.label, s.name);
        expect(d.flagsCollection.isButton, isTrue);
        expect(d.role, SemanticsRole.none);
        expect(d.flagsCollection.isSelected, Tristate.none);
        expect(d.value, isEmpty);
        expect(d.hint, isEmpty);
      }
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-cupertino-tab-bar: each tab has its name, "Tab 1 of 3" '
        'as a hint and its selected state, and no role', (tester) async {
      const slug = 'bad-cupertino-tab-bar';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final (i, s) in _sections(slug).indexed) {
        final d = _tab(slug, s).getSemanticsData();
        expect(d.hint, 'Tab ${i + 1} of 3');
        expect(d.role, SemanticsRole.none);
        expect(d.flagsCollection.isButton, isFalse);
        expect(
          d.flagsCollection.isSelected,
          i == 0 ? Tristate.isTrue : Tristate.isFalse,
        );
      }
      handle.dispose();
    }, variant: _platforms);

    // FL-854: opening a CupertinoTabBar's tab replaces its semantics node, so
    // a screen reader's focus on it is lost; a TabBar's keeps its node, the
    // positive control. Written to fail when the Cupertino one is kept.
    for (final slug in ['good-material', 'bad-cupertino-tab-bar']) {
      final kept = slug == 'good-material';
      testWidgets('$slug: the node of a tab that is opened is '
          '${kept ? 'kept' : 'replaced'}', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final before = _tab(slug, activity).id;
        await _semanticsTap(tester, _tab(slug, activity));
        expect(_showing(tester, slug), 'Showing: Activity');
        expect(_tab(slug, activity).id == before, kept);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('the panel (1.3.1)', () {
    for (final slug in [
      ..._good,
      'bad-no-selected-state',
      'bad-cupertino-tab-bar',
    ]) {
      testWidgets('$slug: one panel, named by its tab, its heading, texts '
          'and button apart', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final s in _sections(slug)) {
          await _semanticsTap(tester, _tab(slug, s));
          final panel = _panel(slug, s);
          final data = panel.getSemanticsData();
          expect(data.label, s.name);
          expect(data.headingLevel, 0);
          expect(
            data.role,
            _tabViews.contains(slug)
                ? SemanticsRole.tabPanel
                : SemanticsRole.none,
          );
          final inside = _inside(panel);
          expect(inside.map((d) => d.label), [
            s.texts.$1,
            s.texts.$2,
            s.texts.$3,
            s.action,
          ]);
          expect(inside.map((d) => d.headingLevel), [3, 0, 0, 0]);
          expect(inside.last.flagsCollection.isButton, isTrue);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect of bad-panel-merged. Written to fail when TabBarView keeps
    // its page's parts apart, or names the panel.
    testWidgets('bad-panel-merged: the heading and the texts are the '
        "panel's own name, and it is all one heading", (tester) async {
      const slug = 'bad-panel-merged';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final s in _sections(slug)) {
        await _semanticsTap(tester, _tab(slug, s));
        final panel = _panel(slug, s);
        final data = panel.getSemanticsData();
        expect(data.role, SemanticsRole.tabPanel);
        expect(data.label, '${s.texts.$1}\n${s.texts.$2}\n${s.texts.$3}');
        expect(data.headingLevel, 3);
        expect(_inside(panel).map((d) => d.label), [s.action]);
      }
      handle.dispose();
    }, variant: _platforms);
  });

  group('the keyboard', () {
    for (final slug in [..._tabBars, 'bad-no-selected-state']) {
      // Each tab is a Tab stop, the arrow keys move focus and open nothing,
      // Right on the last tab stays there, and Home and End do nothing
      // (FL-852). On the web the arrow keys do nothing
      // (web_tests/c07_tabs.spec.js).
      testWidgets('$slug: Tab stops on each tab, then in the panel; the arrow '
          'keys move without opening; Home and End do nothing', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final ids = [for (final s in _sections(slug)) s.id];
        expect(
          await _keys(tester, slug, LogicalKeyboardKey.tab, ids.length + 2),
          ['back', ...ids, 'action'],
        );
        await _keys(tester, slug, LogicalKeyboardKey.space);
        expect(countOf(tester, _id(slug, 'count')), 1);
        // Round again, to the first tab.
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 2), [
          'back',
          ids.first,
        ]);
        expect(
          await _keys(tester, slug, LogicalKeyboardKey.arrowRight, ids.length),
          [...ids.skip(1), ids.last],
        );
        expect(await _keys(tester, slug, LogicalKeyboardKey.home), [ids.last]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.arrowLeft), [
          ids[ids.length - 2],
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.end), [
          ids[ids.length - 2],
        ]);
        expect(_showing(tester, slug), 'Showing: Overview');
        handle.dispose();
      }, variant: _platforms);

      // Left on the first tab goes to whatever control has its middle
      // further left than the tab's left edge (FL-792). On a phone nothing
      // has, and focus stays; in a wider window the example is centred, and
      // the screen's Back button is.
      for (final (size, end) in [
        (const Size(411, 923), 'the first tab'),
        (const Size(800, 600), 'back'),
      ]) {
        testWidgets('$slug: at ${size.width.toInt()} wide, Left on the first '
            'tab goes to $end', (tester) async {
          tester.view.physicalSize = size;
          tester.view.devicePixelRatio = 1;
          addTearDown(tester.view.reset);
          final handle = tester.ensureSemantics();
          await _open(tester, slug);
          final ids = [for (final s in _sections(slug)) s.id];
          final n = ids.length;
          await _keys(tester, slug, LogicalKeyboardKey.tab, n + 1);
          expect(_stop(tester, slug), ids.last);
          expect(await _keys(tester, slug, LogicalKeyboardKey.arrowRight), [
            ids.last,
          ]);
          expect(await _keys(tester, slug, LogicalKeyboardKey.arrowLeft, n), [
            ...ids.reversed.skip(1),
            end == 'back' ? 'back' : ids.first,
          ]);
          expect(_showing(tester, slug), 'Showing: Overview');
          handle.dispose();
        }, variant: _platforms);
      }

      testWidgets('$slug: Space and Enter open the tab with focus, and focus '
          'stays on it', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final sections = _sections(slug);
        await _keys(tester, slug, LogicalKeyboardKey.tab, 3);
        expect(_stop(tester, slug), sections[1].id);
        expect(await _keys(tester, slug, LogicalKeyboardKey.space), [
          sections[1].id,
        ]);
        expect(_showing(tester, slug), 'Showing: ${sections[1].name}');
        expect(await _keys(tester, slug, LogicalKeyboardKey.tab), [
          sections[2].id,
        ]);
        expect(await _keys(tester, slug, LogicalKeyboardKey.enter), [
          sections[2].id,
        ]);
        expect(_showing(tester, slug), 'Showing: ${sections[2].name}');
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect of bad-cupertino-tab-bar (FL-854): the panel's button is a
    // stop, the tabs are none. Written to fail when a tab takes focus.
    testWidgets('bad-cupertino-tab-bar: Tab never reaches a tab', (
      tester,
    ) async {
      const slug = 'bad-cupertino-tab-bar';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      expect(await _keys(tester, slug, LogicalKeyboardKey.tab, 5), [
        'back',
        'action',
        'back',
        'action',
        'back',
      ]);
      for (final s in _sections(slug)) {
        final d = _tab(slug, s).getSemanticsData();
        expect(d.flagsCollection.isFocused, Tristate.none, reason: s.name);
        expect(d.hasAction(SemanticsAction.focus), isFalse, reason: s.name);
      }
      expect(_showing(tester, slug), 'Showing: Overview');
      handle.dispose();
    }, variant: _platforms);
  });
}
