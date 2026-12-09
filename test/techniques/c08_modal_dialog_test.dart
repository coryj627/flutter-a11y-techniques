import 'dart:ui' show Tristate;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c08_modal_dialog/c08_modal_dialog.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C08 Modal dialog (docs/specs/C08-modal-dialog.md).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus and names it by
/// its identifier, or, when no control has focus, names the scope that has
/// it ('dialog' for the dialog's route, 'screen' for the example's).
/// Every check that a key did nothing presses that key alone, checks that
/// the dialog is still shown a second later and focus has not moved, and
/// then shows in the same test that the dialog can be closed.
///
/// What Android's Back and VoiceOver's escape gesture do is stood in for by
/// `handlePopRoute`, the message both engines send when nothing in the
/// semantics tree takes the gesture (I08's widget test, from the source).
final _open = exampleOpener(c08ModalDialog);

const _good = ['good-material'];
const _bad = ['bad-unnamed', 'bad-focus-left-behind', 'bad-overlay'];
const _all = [..._good, ..._bad];

/// The examples whose dialog is a route, shown with `showDialog`.
const _routes = ['good-material', 'bad-unnamed', 'bad-focus-left-behind'];

/// The examples where keyboard focus goes into the dialog.
const _focusIn = ['good-material', 'bad-unnamed'];

const _title = 'Share Ridge loop';
const _message = 'Anyone with the link can see the route and the campsites.';

/// Checked as Android and as iOS: what the dialog's node is named, and the
/// keys, do not depend on the platform in the source read (material/
/// dialog.dart: `Dialog` gives its node the dialog role on every platform),
/// and this shows it.
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c08-$slug-$part';

int _closed(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'count'));

/// The line of buttons pressed: "Pressed: none", "Pressed: Edit trip,
/// Cancel".
String _pressed(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'pressed')),
        matching: find.byType(Text),
      ),
    )
    .data!;

/// Whether the dialog is shown: its two buttons are on the screen.
bool _shown(String slug) =>
    byId(_id(slug, 'cancel')).evaluate().isNotEmpty &&
    byId(_id(slug, 'copy')).evaluate().isNotEmpty;

/// Where keyboard focus is: 'back', a part of the example ('open', 'edit',
/// 'cancel', 'copy'), 'dialog' when it is on the dialog's route and on no
/// control there, 'screen' when it is on the example's screen and on no
/// control, or 'none'.
///
/// A control is named by the node whose semantics say it has focus, and,
/// while the dialog hides the screen behind it from the semantics tree, by
/// the test identifier of the focused widget's `TestId`: a control behind
/// the dialog has no node then.
String _stop(WidgetTester tester, String slug) {
  const parts = ['open', 'edit', 'cancel', 'copy'];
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
    if (key is ValueKey<String> && key.value.startsWith('c08-$slug-')) {
      part = key.value.substring('c08-$slug-'.length);
      return false;
    }
    return true;
  });
  if (parts.contains(part)) return part!;
  final route = ModalRoute.of(context);
  if (route is PopupRoute) return 'dialog';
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

/// Opens the example, tabs to Share trip (Back first), and presses Enter.
Future<void> _showByKeyboard(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  expect(await _tabs(tester, slug, 2), ['back', 'open']);
  await _key(tester, LogicalKeyboardKey.enter);
  expect(_shown(slug), isTrue, reason: 'Enter on Share trip shows the dialog');
}

/// Expects the dialog closed on the example's screen: the count says
/// [closed], and keyboard focus is back on Share trip.
void _expectClosed(WidgetTester tester, String slug, int closed) {
  expect(_shown(slug), isFalse, reason: 'the dialog is still shown');
  expect(byId(_id(slug, 'count')), findsOneWidget, reason: 'the screen left');
  expect(_closed(tester, slug), closed);
  expect(_stop(tester, slug), 'open');
}

/// The nodes with the dialog role, and the nodes that name a route.
List<SemanticsData> _withRole(WidgetTester tester, SemanticsRole role) =>
    semanticsNodes(tester).where((d) => d.role == role).toList();

List<SemanticsData> _namingRoutes(WidgetTester tester) =>
    semanticsNodes(tester).where((d) => d.flagsCollection.namesRoute).toList();

/// The identifiers of the example's parts that are in the semantics tree.
Set<String> _partsInTree(WidgetTester tester, String slug) => {
  for (final d in semanticsNodes(tester))
    if (d.identifier.startsWith('c08-$slug-'))
      d.identifier.substring('c08-$slug-'.length),
};

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c08ModalDialog.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c08ModalDialog.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(c08ModalDialog.examples.where((e) => e.isCustomSolution), isEmpty);
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the dialog shown', (tester) async {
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
          await tester.tap(byId(_id(slug, 'open')));
          await tester.pumpAndSettle();
          expect(_shown(slug), isTrue);
          await check();
          handle.dispose();
        });
      }
    }
  });

  group('every example', () {
    for (final slug in _all) {
      testWidgets('$slug: its buttons, the count, and the dialog\'s title, '
          'message and buttons', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final (part, name) in [
          ('open', 'Share trip'),
          ('edit', 'Edit trip'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name, reason: part);
          expect(data.flagsCollection.isButton, isTrue, reason: part);
        }
        expect(_closed(tester, slug), 0);
        expect(_shown(slug), isFalse);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        for (final (part, name) in [
          ('cancel', 'Cancel'),
          ('copy', 'Copy link'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name, reason: part);
          expect(data.flagsCollection.isButton, isTrue, reason: part);
        }
        expect(dataById(_id(slug, 'message')).label, _message);
        await tester.tap(byId(_id(slug, 'copy')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
        expect(_pressed(tester, slug), 'Pressed: Copy link');
        handle.dispose();
      });

      // S05 R5: the title is a heading, level 2, in every example: the
      // examples differ in what makes the dialog a dialog, not in this.
      testWidgets('$slug: the title is a level-2 heading of its own', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final title = dataById(_id(slug, 'title'));
        expect(title.label, _title);
        expect(title.headingLevel, 2);
        handle.dispose();
      }, variant: _platforms);

      // While the dialog is shown the screen behind it is not in the
      // semantics tree, in every example: a route's barrier, and the
      // overlay's ModalBarrier, block the semantics of what is below.
      testWidgets('$slug: the screen behind the dialog leaves the semantics '
          'tree while it is shown, and comes back', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'edit', 'count']),
        );
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final parts = _partsInTree(tester, slug);
        expect(parts, containsAll(['title', 'message', 'cancel', 'copy']));
        expect(parts.intersection({'open', 'edit', 'count'}), isEmpty);
        expect(
          semanticsNodes(tester).where((d) => d.label == 'Ridge loop'),
          isEmpty,
        );
        await tester.tap(byId(_id(slug, 'cancel')));
        await tester.pumpAndSettle();
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'edit', 'count']),
        );
        handle.dispose();
      });
    }
  });

  group('role and name (4.1.2)', () {
    testWidgets('good-material: one node with the dialog role, named by the '
        'title, which names the route', (tester) async {
      const slug = 'good-material';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final dialog = dataById(_id(slug, 'dialog'));
      expect(dialog.role, SemanticsRole.dialog);
      expect(dialog.label, _title);
      expect(dialog.flagsCollection.namesRoute, isTrue);
      expect(_withRole(tester, SemanticsRole.dialog), hasLength(1));
      expect(_namingRoutes(tester).map((d) => d.label), [_title]);
      handle.dispose();
    }, variant: _platforms);

    // The defect: the dialog's node has the role and no name, and nothing
    // names the route. Written to fail when the dialog gets a name.
    testWidgets('bad-unnamed: the dialog\'s node has no name, and nothing '
        'names the route', (tester) async {
      const slug = 'bad-unnamed';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final dialog = dataById(_id(slug, 'dialog'));
      expect(dialog.role, SemanticsRole.dialog);
      expect(dialog.label, '');
      expect(dialog.flagsCollection.namesRoute, isFalse);
      expect(_namingRoutes(tester), isEmpty);
      // The positive control, in the same test: the title is in the tree,
      // as the heading it is in every example.
      expect(dataById(_id(slug, 'title')).label, _title);
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-focus-left-behind: named as good-material is', (
      tester,
    ) async {
      const slug = 'bad-focus-left-behind';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final dialog = dataById(_id(slug, 'dialog'));
      expect(dialog.role, SemanticsRole.dialog);
      expect(dialog.label, _title);
      expect(dialog.flagsCollection.namesRoute, isTrue);
      handle.dispose();
    });

    // The defect: nothing has the dialog role, and nothing names a route.
    testWidgets('bad-overlay: no node has the dialog role or a name for it', (
      tester,
    ) async {
      const slug = 'bad-overlay';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue);
      expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
      expect(_withRole(tester, SemanticsRole.alertDialog), isEmpty);
      expect(_namingRoutes(tester), isEmpty);
      handle.dispose();
    }, variant: _platforms);
  });

  group('keyboard focus (2.4.3, 2.1.2)', () {
    for (final slug in _focusIn) {
      testWidgets('$slug: Enter opens the dialog and puts focus on its '
          'route; Tab and Shift+Tab go round its two buttons', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'dialog');
        expect(await _tabs(tester, slug, 4), [
          'cancel',
          'copy',
          'cancel',
          'copy',
        ]);
        expect(await _tabs(tester, slug, 4, shift: true), [
          'cancel',
          'copy',
          'cancel',
          'copy',
        ]);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Escape closes the dialog and focus goes back to '
          'Share trip', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _tabs(tester, slug, 1);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug, 1);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Enter on Cancel closes the dialog and focus goes '
          'back to Share trip', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(await _tabs(tester, slug, 1), ['cancel']);
        await _key(tester, LogicalKeyboardKey.enter);
        _expectClosed(tester, slug, 1);
        expect(_pressed(tester, slug), 'Pressed: Cancel');
        handle.dispose();
      });
    }

    // The defect of both: keyboard focus stays on Share trip, behind the
    // dialog, and Tab goes on to Edit trip, behind it too, which Space
    // presses; Escape does nothing. Then, in the same test, the positive
    // control: a tap on Cancel closes the dialog, so it was open and can
    // close.
    for (final slug in ['bad-focus-left-behind', 'bad-overlay']) {
      testWidgets('$slug: focus stays behind the dialog, Tab reaches the '
          'screen behind it, and Escape does nothing', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(FocusManager.instance.primaryFocus?.context, isNotNull);
        expect(
          ModalRoute.of(FocusManager.instance.primaryFocus!.context!),
          isA<PageRoute<dynamic>>(),
        );
        expect(await _tabs(tester, slug, 1), ['edit']);
        expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
        await tester.pump(const Duration(seconds: 1));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue, reason: 'Escape closed the dialog');
        expect(_closed(tester, slug), 0);
        expect(_stop(tester, slug), 'edit');
        // Space presses Edit trip, behind the dialog, which stays open.
        await _key(tester, LogicalKeyboardKey.space);
        expect(_shown(slug), isTrue);
        await tester.tap(byId(_id(slug, 'cancel')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_closed(tester, slug), 1);
        expect(_pressed(tester, slug), 'Pressed: Edit trip, Cancel');
        handle.dispose();
      }, variant: _platforms);
    }
    // bad-overlay leaves focus on Share trip, so Enter can press it again
    // while the dialog is shown. That must not show a second dialog over
    // the first: Cancel would close only one, and the other would be left
    // in the app's overlay after the screen had gone.
    testWidgets('bad-overlay: Enter on Share trip again shows no second '
        'dialog, and none is left after Cancel and leaving the screen', (
      tester,
    ) async {
      const slug = 'bad-overlay';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(_stop(tester, slug), 'open');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(byId(_id(slug, 'cancel')), findsOneWidget, reason: 'one dialog');
      expect(find.text(_message), findsOneWidget);
      await tester.tap(byId(_id(slug, 'cancel')));
      await tester.pumpAndSettle();
      expect(byId(_id(slug, 'cancel')), findsNothing);
      expect(find.text(_message), findsNothing);
      expect(_closed(tester, slug), 1);
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(byId(_id(slug, 'count')), findsNothing, reason: 'the screen');
      expect(byId(_id(slug, 'cancel')), findsNothing);
      expect(find.text(_message), findsNothing);
      handle.dispose();
    }, variant: _platforms);
  });

  group('Back and VoiceOver\'s escape gesture', () {
    // As the engines send them when nothing in the semantics tree takes the
    // gesture: the route on top, the dialog's, is popped.
    for (final slug in _routes) {
      testWidgets('$slug: the pop the engines send closes the dialog', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue);
        expect(await tester.binding.handlePopRoute(), isTrue);
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(byId(_id(slug, 'count')), findsOneWidget);
        expect(_closed(tester, slug), 1);
        handle.dispose();
      }, variant: _platforms);
    }

    // bad-overlay is no route: the pop the engines send takes the screen
    // behind it away instead, and the dialog with it.
    testWidgets('bad-overlay: the pop the engines send leaves the screen', (
      tester,
    ) async {
      const slug = 'bad-overlay';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      expect(_shown(slug), isTrue);
      expect(await tester.binding.handlePopRoute(), isTrue);
      await tester.pumpAndSettle();
      expect(byId(_id(slug, 'count')), findsNothing);
      handle.dispose();
    });
  });

  group('large text', () {
    for (final slug in _all) {
      testWidgets('$slug does not overflow at 200% text on a phone, with '
          'the dialog shown', (tester) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        await tester.ensureVisible(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue);
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('the SDK on its own', () {
    Future<void> show(WidgetTester tester, Widget dialog) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () =>
                    showDialog<void>(context: context, builder: (_) => dialog),
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
    }

    // FL-701. A Dialog's plain text is merged into the dialog's own node:
    // no node holds the title or the message, and the title is no heading.
    testWidgets('FL-701: a Dialog\'s plain text is merged into its node', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        const Dialog(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [Text('Title'), Text('Message')],
          ),
        ),
      );
      final dialogs = _withRole(tester, SemanticsRole.dialog);
      expect(dialogs, hasLength(1));
      expect(dialogs.single.label, 'Title\nMessage');
      expect(
        semanticsNodes(tester)
            .where((n) => n.label == 'Title' || n.label == 'Message'),
        isEmpty,
      );
      handle.dispose();
    });

    // FL-700, the part a widget test can see: AlertDialog names its route
    // on a node of its own inside the dialog's ("Alert" on Android, its
    // semanticLabel when given), and Dialog names none. On the web that
    // node is not the dialog element's name (the web tests and the probe).
    testWidgets('FL-700: AlertDialog names its route on a node inside the '
        'dialog\'s, and Dialog names none', (tester) async {
      final handle = tester.ensureSemantics();
      for (final (dialog, expected) in [
        (const AlertDialog(title: Text('Title')), ['Alert']),
        (
          const AlertDialog(title: Text('Title'), semanticLabel: 'Label'),
          ['Label'],
        ),
        (const Dialog(child: Text('Body')), <String>[]),
      ]) {
        await show(tester, dialog);
        expect(
          _namingRoutes(tester).map((d) => d.label),
          expected,
          reason: '$dialog',
        );
        final named = _withRole(
          tester,
          dialog is AlertDialog
              ? SemanticsRole.alertDialog
              : SemanticsRole.dialog,
        );
        expect(named, hasLength(1));
        // The dialog's own node does not name the route.
        expect(named.single.flagsCollection.namesRoute, isFalse);
        await tester.tapAt(Offset.zero);
        await tester.pumpAndSettle();
      }
      handle.dispose();
    });
  });
}
