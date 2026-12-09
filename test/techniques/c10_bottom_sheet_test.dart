import 'dart:ui' show Tristate;

import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c10_bottom_sheet/c10_bottom_sheet.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C10 Bottom sheet (docs/specs/C10-bottom-sheet.md).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus and names it by
/// its identifier, or, when no control has focus, names the scope that has
/// it ('sheet' for the sheet's route, 'screen' for the example's). Every
/// check that a key did nothing presses that key alone, checks that the
/// sheet is still shown a second later and focus has not moved, and then
/// shows in the same test that the sheet can be closed.
///
/// What Android's Back and VoiceOver's escape gesture do is stood in for by
/// `handlePopRoute`, the message both engines send when nothing in the
/// semantics tree takes the gesture (I08's widget test, from the source).
final _open = exampleOpener(c10BottomSheet);

const _good = ['good-material', 'good-cupertino'];
const _bad = ['bad-unnamed', 'bad-not-dismissible', 'bad-persistent'];
const _all = [..._good, ..._bad];

/// The examples whose sheet is modal: a route with a barrier.
const _modal = [
  'good-material',
  'good-cupertino',
  'bad-unnamed',
  'bad-not-dismissible',
];

/// The examples whose content is given the dialog role and the title as
/// its name.
const _named = ['good-material', 'good-cupertino', 'bad-not-dismissible'];

/// The examples whose sheet closes on Escape.
const _escapes = ['good-material', 'good-cupertino', 'bad-unnamed'];

/// The examples with Material's drag handle.
const _handled = [
  'good-material',
  'bad-unnamed',
  'bad-not-dismissible',
  'bad-persistent',
];

const _title = 'Sort trails';

/// Checked as Android and as iOS: the sheet's route is named differently
/// on each (FL-740), and this shows what each gets.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c10-$slug-$part';

int _closed(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'count'));

/// The text of the line with the identifier [part]: "Pressed: none",
/// "Sorted by distance".
String _line(WidgetTester tester, String slug, String part) => tester
    .widget<Text>(
      find.descendant(of: byId(_id(slug, part)), matching: find.byType(Text)),
    )
    .data!;

/// Whether the sheet is shown: its two buttons are on the screen.
bool _shown(String slug) =>
    byId(_id(slug, 'distance')).evaluate().isNotEmpty &&
    byId(_id(slug, 'length')).evaluate().isNotEmpty;

/// Where keyboard focus is: 'back', a part of the example ('open',
/// 'filter', 'distance', 'length'), 'sheet' when it is on the sheet's route
/// and on no control there, 'screen' when it is on the example's screen and
/// on no control, or 'none'.
///
/// A control is named by the node whose semantics say it has focus, and,
/// while the sheet hides the screen behind it from the semantics tree, by
/// the test identifier of the focused widget's `TestId`: a control behind
/// the sheet has no node then.
String _stop(WidgetTester tester, String slug) {
  const parts = ['open', 'filter', 'distance', 'length'];
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  expect(focused.length, lessThanOrEqualTo(1), reason: 'two nodes have focus');
  if (focused.isNotEmpty) {
    final node = focused.single;
    if (node.tooltip == 'Back') return 'back';
    for (final part in parts) {
      if (node.identifier == _id(slug, part)) return part;
    }
    return 'other: ${node.identifier} ${node.label}';
  }
  final context = FocusManager.instance.primaryFocus?.context;
  if (context == null) return 'none';
  String? part;
  context.visitAncestorElements((e) {
    final key = e.widget.key;
    if (key is ValueKey<String> && key.value.startsWith('c10-$slug-')) {
      part = key.value.substring('c10-$slug-'.length);
      return false;
    }
    return true;
  });
  if (parts.contains(part)) return part!;
  final route = ModalRoute.of(context);
  if (route is PopupRoute) return 'sheet';
  if (route is PageRoute) return 'screen';
  return 'none';
}

/// Presses [key] (with Shift when [shift]) and returns whether anything
/// in the app handled it.
Future<bool> _key(
  WidgetTester tester,
  LogicalKeyboardKey key, {
  bool shift = false,
}) async {
  if (shift) await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
  final handled = await tester.sendKeyEvent(key);
  if (shift) await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
  await tester.pumpAndSettle();
  return handled;
}

/// Presses Tab [n] times and names the stop after each.
Future<List<String>> _tabs(
  WidgetTester tester,
  String slug,
  int n, {
  bool shift = false,
}) async {
  final stops = <String>[];
  for (var i = 0; i < n; i++) {
    await _key(tester, LogicalKeyboardKey.tab, shift: shift);
    stops.add(_stop(tester, slug));
  }
  return stops;
}

/// Opens the example, tabs to Change order (Back first), and presses Enter.
Future<void> _showByKeyboard(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  expect(await _tabs(tester, slug, 2), ['back', 'open']);
  await _key(tester, LogicalKeyboardKey.enter);
  expect(_shown(slug), isTrue, reason: 'Enter on Change order shows it');
}

/// Shows the sheet with a tap on Change order.
Future<void> _showByTap(WidgetTester tester, String slug) async {
  await tester.tap(byId(_id(slug, 'open')));
  await tester.pumpAndSettle();
  expect(_shown(slug), isTrue, reason: 'a tap on Change order shows it');
}

/// Expects the sheet closed on the example's screen: the count says
/// [closed], and, when [focusBack], keyboard focus is back on Change order.
void _expectClosed(
  WidgetTester tester,
  String slug,
  int closed, {
  bool focusBack = true,
}) {
  expect(_shown(slug), isFalse, reason: 'the sheet is still shown');
  expect(byId(_id(slug, 'count')), findsOneWidget, reason: 'the screen left');
  expect(_closed(tester, slug), closed);
  if (focusBack) expect(_stop(tester, slug), 'open');
}

List<SemanticsData> _withRole(WidgetTester tester, SemanticsRole role) =>
    semanticsNodes(tester).where((d) => d.role == role).toList();

/// The name of the route on top, as the Android and iOS engines read it:
/// the first non-empty label of a node that names a route, depth first,
/// under the last node that scopes one; null when none names it. Android
/// gives it to the window as its pane title (C08's probe).
String? _routeName(WidgetTester tester) {
  SemanticsNode? last;
  void routes(SemanticsNode n) {
    if (n.getSemanticsData().flagsCollection.scopesRoute) last = n;
    n.visitChildren((c) {
      routes(c);
      return true;
    });
  }

  routes(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  String? name;
  void find(SemanticsNode n) {
    if (name != null) return;
    final d = n.getSemanticsData();
    if (d.flagsCollection.namesRoute && d.label.isNotEmpty) {
      name = d.label;
      return;
    }
    n.visitChildren((c) {
      find(c);
      return name == null;
    });
  }

  if (last != null) find(last!);
  return name;
}

/// The identifiers of the example's parts that are in the semantics tree.
Set<String> _partsInTree(WidgetTester tester, String slug) => {
  for (final d in semanticsNodes(tester))
    if (d.identifier.startsWith('c10-$slug-'))
      d.identifier.substring('c10-$slug-'.length),
};

/// The semantics nodes, with their ids, that have [action].
List<SemanticsNode> _withAction(WidgetTester tester, SemanticsAction action) {
  final found = <SemanticsNode>[];
  void visit(SemanticsNode n) {
    if (!n.isMergedIntoParent && n.getSemanticsData().hasAction(action)) {
      found.add(n);
    }
    n.visitChildren((c) {
      visit(c);
      return true;
    });
  }

  visit(
    tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!,
  );
  return found;
}

/// The drag handle's node: Material's sheet labels it "Dismiss", a button.
List<SemanticsNode> _handles(WidgetTester tester) => [
  for (final n in _withAction(tester, SemanticsAction.tap))
    if (n.getSemanticsData().label == 'Dismiss' &&
        n.getSemanticsData().flagsCollection.isButton)
      n,
];

Future<void> _perform(
  WidgetTester tester,
  SemanticsNode node,
  SemanticsAction action,
) async {
  tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(
    node.id,
    action,
  );
  await tester.pumpAndSettle();
}

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c10BottomSheet.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c10BottomSheet.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(
      c10BottomSheet.examples
          .where((e) => e.isCustomSolution)
          .map((e) => e.slug),
      _good,
    );
    // No platform applies: the good examples' role and name are the
    // project's own fill (FL-740).
    expect(
      c10BottomSheet.platforms.values.map((s) => s.applicability),
      everyElement(Applicability.limitation),
    );
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the sheet shown', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check() async {
            await expectLater(
              tester,
              meetsGuideline(androidTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
            await expectLater(
              tester,
              meetsGuideline(labeledTapTargetGuideline),
            );
            await expectLater(tester, meetsGuideline(textContrastGuideline));
          }

          await check();
          await _showByTap(tester, slug);
          await check();
          handle.dispose();
        });
      }
    }
  });

  group('every example', () {
    for (final slug in _all) {
      testWidgets('$slug: its buttons, the order, the count, and the '
          'sheet\'s title and buttons; a choice sorts the trails and closes '
          'the sheet', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (part, name) in [
          ('open', 'Change order'),
          ('filter', 'Filter'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name, reason: part);
          expect(data.flagsCollection.isButton, isTrue, reason: part);
        }
        expect(_closed(tester, slug), 0);
        expect(_line(tester, slug, 'order'), 'Sorted by distance');
        expect(_line(tester, slug, 'pressed'), 'Pressed: none');
        expect(_shown(slug), isFalse);
        await _showByTap(tester, slug);
        for (final (part, name) in [
          ('distance', 'By distance'),
          ('length', 'By length'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name, reason: part);
          expect(data.flagsCollection.isButton, isTrue, reason: part);
        }
        await tester.tap(byId(_id(slug, 'length')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
        expect(_line(tester, slug, 'order'), 'Sorted by length');
        expect(_line(tester, slug, 'pressed'), 'Pressed: By length');
        handle.dispose();
      });

      // S05 R5: the title is a heading, level 2, in every example: the
      // examples differ in what makes the sheet a dialog, not in this.
      testWidgets('$slug: the title is a level-2 heading of its own', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _showByTap(tester, slug);
        final title = dataById(_id(slug, 'title'));
        expect(title.label, _title);
        expect(title.headingLevel, 2);
        handle.dispose();
      }, variant: _platforms);
    }

    // While a modal sheet is shown the screen behind it is not in the
    // semantics tree: its route's barrier blocks the semantics of what is
    // below.
    for (final slug in _modal) {
      testWidgets('$slug: the screen behind the sheet leaves the semantics '
          'tree while it is shown, and comes back', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'filter', 'count', 'order']),
        );
        await _showByTap(tester, slug);
        final parts = _partsInTree(tester, slug);
        expect(parts, containsAll(['title', 'distance', 'length']));
        expect(
          parts.intersection({'open', 'filter', 'count', 'order'}),
          isEmpty,
        );
        expect(
          semanticsNodes(tester).where((d) => d.label == 'Ridge camp trails'),
          isEmpty,
        );
        await tester.tap(byId(_id(slug, 'distance')));
        await tester.pumpAndSettle();
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'filter', 'count', 'order']),
        );
        handle.dispose();
      });
    }

    // The defect of bad-persistent: the screen behind stays in the tree
    // while the sheet is shown. Written to fail if the sheet comes to hide
    // it.
    testWidgets('bad-persistent: the screen behind the sheet stays in the '
        'semantics tree while it is shown', (tester) async {
      const slug = 'bad-persistent';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _showByTap(tester, slug);
      expect(
        _partsInTree(tester, slug),
        containsAll(['open', 'filter', 'count', 'order', 'title', 'length']),
      );
      handle.dispose();
    });
  });

  group('role and name (4.1.2)', () {
    for (final slug in _named) {
      testWidgets('$slug: one node with the dialog role, named by the '
          'title, which scopes and names the route on top', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _showByTap(tester, slug);
        final sheet = dataById(_id(slug, 'sheet'));
        expect(sheet.role, SemanticsRole.dialog);
        expect(sheet.label, _title);
        expect(sheet.flagsCollection.scopesRoute, isTrue);
        expect(sheet.flagsCollection.namesRoute, isTrue);
        expect(_withRole(tester, SemanticsRole.dialog), hasLength(1));
        expect(_routeName(tester), _title);
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect: no node has the dialog role, and the route's name is the
    // sheet's own, "Dialog" on Android and none on iOS (FL-740). Written to
    // fail if the sheet gets the role, or the title as its name.
    testWidgets('bad-unnamed: no node has the dialog role, and the route '
        'is not named by the title', (tester) async {
      const slug = 'bad-unnamed';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _showByTap(tester, slug);
      expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
      expect(
        _routeName(tester),
        defaultTargetPlatform == TargetPlatform.iOS ? isNull : 'Dialog',
      );
      expect(
        semanticsNodes(tester)
            .where((d) => d.label == _title && d.flagsCollection.namesRoute),
        isEmpty,
      );
      // The positive control, in the same test: the title is in the tree,
      // as the heading it is in every example.
      expect(dataById(_id(slug, 'title')).headingLevel, 2);
      handle.dispose();
    }, variant: _platforms);

    // A persistent sheet is no route: the route on top is still the
    // screen's, and nothing has the dialog role.
    testWidgets('bad-persistent: no node has the dialog role, and the '
        'route on top is the screen\'s', (tester) async {
      const slug = 'bad-persistent';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      // On Android the screen's route is named by its title; on iOS no
      // node names it. Either way, the sheet does not change it.
      final before = _routeName(tester);
      await _showByTap(tester, slug);
      expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
      expect(_routeName(tester), before);
      handle.dispose();
    }, variant: _platforms);
  });

  group('drag handle and scrim', () {
    // Material's drag handle: a button named "Dismiss", at least 48 by 48,
    // whose tap action closes the sheet. It takes no keyboard focus
    // (the keyboard tests: Tab never stops on it).
    for (final slug in _handled) {
      testWidgets('$slug: the drag handle is a 48 by 48 button, Dismiss, '
          'whose tap action closes the sheet', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _showByTap(tester, slug);
        final handles = _handles(tester);
        expect(handles, hasLength(1));
        final size = handles.single.rect.size;
        expect(size.width, greaterThanOrEqualTo(48));
        expect(size.height, greaterThanOrEqualTo(48));
        await _perform(tester, handles.single, SemanticsAction.tap);
        _expectClosed(tester, slug, 1, focusBack: false);
        handle.dispose();
      });
    }

    testWidgets('good-cupertino: the popup has no drag handle', (tester) async {
      const slug = 'good-cupertino';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _showByTap(tester, slug);
      expect(_handles(tester), isEmpty);
      handle.dispose();
    });

    // A screen reader's dismiss action (TalkBack's Dismiss): on the scrim
    // of the dismissible Material sheets, labelled "Scrim", and on the
    // persistent sheet itself. Cupertino's barrier has none by default
    // (`semanticsDismissible: false`), and the engines' pop closes it.
    for (final slug in ['good-material', 'bad-unnamed', 'bad-persistent']) {
      testWidgets('$slug: a dismiss action closes the sheet', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _showByTap(tester, slug);
        final dismissers = _withAction(tester, SemanticsAction.dismiss);
        expect(dismissers, hasLength(1));
        if (slug != 'bad-persistent') {
          expect(dismissers.single.getSemanticsData().label, 'Scrim');
        }
        await _perform(tester, dismissers.single, SemanticsAction.dismiss);
        _expectClosed(tester, slug, 1, focusBack: false);
        handle.dispose();
      });
    }

    // The defect of bad-not-dismissible, for a screen reader: no node has a
    // dismiss action, and a tap on the scrim does nothing. Then the
    // positive control: the drag handle closes it.
    testWidgets('bad-not-dismissible: no dismiss action, and a tap on the '
        'scrim does nothing', (tester) async {
      const slug = 'bad-not-dismissible';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _showByTap(tester, slug);
      expect(_withAction(tester, SemanticsAction.dismiss), isEmpty);
      await tester.tapAt(const Offset(20, 20));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue, reason: 'a tap on the scrim closed it');
      await _perform(tester, _handles(tester).single, SemanticsAction.tap);
      _expectClosed(tester, slug, 1, focusBack: false);
      handle.dispose();
    });

    testWidgets('good-material: a tap on the scrim closes the sheet', (
      tester,
    ) async {
      const slug = 'good-material';
      await _open(tester, slug);
      await _showByTap(tester, slug);
      await tester.tapAt(const Offset(20, 20));
      await tester.pumpAndSettle();
      _expectClosed(tester, slug, 1, focusBack: false);
    });
  });

  group('keyboard focus (2.4.3, 2.1.2)', () {
    for (final slug in _modal) {
      testWidgets('$slug: Enter opens the sheet and puts focus on its '
          'route; Tab and Shift+Tab go round its two buttons', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'sheet');
        expect(await _tabs(tester, slug, 4), [
          'distance',
          'length',
          'distance',
          'length',
        ]);
        expect(await _tabs(tester, slug, 4, shift: true), [
          'distance',
          'length',
          'distance',
          'length',
        ]);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Enter on By length sorts the trails, closes the '
          'sheet, and focus goes back to Change order', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(await _tabs(tester, slug, 2), ['distance', 'length']);
        await _key(tester, LogicalKeyboardKey.enter);
        _expectClosed(tester, slug, 1);
        expect(_line(tester, slug, 'order'), 'Sorted by length');
        handle.dispose();
      });
    }

    for (final slug in _escapes) {
      testWidgets('$slug: Escape closes the sheet and focus goes back to '
          'Change order', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _tabs(tester, slug, 1);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug, 1);
        expect(_line(tester, slug, 'pressed'), 'Pressed: none');
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect of bad-not-dismissible: Escape is not handled, and a
    // second later the sheet is still shown with focus where it was. Then
    // the positive control, in the same test: Enter on a button closes it.
    testWidgets('bad-not-dismissible: Escape does nothing', (tester) async {
      const slug = 'bad-not-dismissible';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(await _tabs(tester, slug, 1), ['distance']);
      expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue, reason: 'Escape closed the sheet');
      expect(_stop(tester, slug), 'distance');
      expect(_closed(tester, slug), 0);
      await _key(tester, LogicalKeyboardKey.enter);
      _expectClosed(tester, slug, 1);
      handle.dispose();
    }, variant: _platforms);

    // The defect of bad-persistent: the sheet takes no focus, which stays
    // on Change order, and Tab goes on to Filter, behind the sheet, which
    // Space presses while the sheet stays shown; Escape does nothing. Then
    // the positive control: a tap on By distance closes it.
    testWidgets('bad-persistent: focus stays on the screen, Tab reaches '
        'Filter, and Escape does nothing', (tester) async {
      const slug = 'bad-persistent';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(_stop(tester, slug), 'open');
      expect(
        ModalRoute.of(FocusManager.instance.primaryFocus!.context!),
        isA<PageRoute<dynamic>>(),
      );
      expect(await _tabs(tester, slug, 1), ['filter']);
      await _key(tester, LogicalKeyboardKey.space);
      expect(_shown(slug), isTrue);
      expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
      await tester.pump(const Duration(seconds: 1));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue, reason: 'Escape closed the sheet');
      expect(_stop(tester, slug), 'filter');
      await tester.tap(byId(_id(slug, 'distance')));
      await tester.pumpAndSettle();
      _expectClosed(tester, slug, 1, focusBack: false);
      expect(_line(tester, slug, 'pressed'), 'Pressed: Filter, By distance');
      handle.dispose();
    }, variant: _platforms);
  });

  group('Back and VoiceOver\'s escape gesture', () {
    // As the engines send them when nothing in the semantics tree takes the
    // gesture: the route on top, the sheet's, is popped; the persistent
    // sheet is a local history entry of the screen, which goes first.
    for (final slug in _all) {
      testWidgets('$slug: the pop the engines send closes the sheet', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _showByTap(tester, slug);
        expect(await tester.binding.handlePopRoute(), isTrue);
        await tester.pumpAndSettle();
        _expectClosed(tester, slug, 1, focusBack: false);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('large text', () {
    for (final slug in _all) {
      testWidgets('$slug does not overflow at 200% text on a phone, with '
          'the sheet shown', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        await _showByTap(tester, slug);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'length')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'length')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
      });
    }
  });

  group('the SDK on its own (FL-740)', () {
    Future<void> show(
      WidgetTester tester,
      void Function(BuildContext context) open,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () => open(context),
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
    }

    // showModalBottomSheet names its route "Dialog" on Android (its own
    // node, which scopes the route), nothing on iOS, and gives no node the
    // dialog role; its content's title does not name it.
    testWidgets('FL-740: a modal bottom sheet is named "Dialog" on Android '
        'and nothing on iOS, and has no dialog role', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        (context) => showModalBottomSheet<void>(
          context: context,
          builder: (_) => const Text('Title'),
        ),
      );
      expect(find.text('Title'), findsOneWidget);
      expect(
        _routeName(tester),
        defaultTargetPlatform == TargetPlatform.iOS ? isNull : 'Dialog',
      );
      expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
      handle.dispose();
    }, variant: _platforms);

    // showCupertinoModalPopup pushes no node that scopes or names a route,
    // and none with the dialog role: the route on top for the engines is
    // still the screen's.
    testWidgets('FL-740: a Cupertino modal popup scopes no route and has '
        'no dialog role', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        (context) => showCupertinoModalPopup<void>(
          context: context,
          builder: (_) => const CupertinoPopupSurface(child: Text('Title')),
        ),
      );
      expect(find.text('Title'), findsOneWidget);
      expect(
        semanticsNodes(tester).where((d) => d.flagsCollection.scopesRoute),
        isEmpty,
      );
      expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
      handle.dispose();
    }, variant: _platforms);
  });
}
