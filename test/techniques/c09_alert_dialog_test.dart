import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c09_alert_dialog/c09_alert_dialog.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C09 Alert and confirmation dialog
/// (docs/specs/C09-alert-dialog.md).
///
/// Every keyboard stop is named, never counted: after each key the test
/// finds the node whose semantics say it has keyboard focus and names it by
/// its identifier, or, when no control has focus, names the scope that has
/// it ('alert' for the alert's route, 'screen' for the example's). Every
/// check that a key did nothing presses that key alone, checks a second
/// later that the alert is still shown and the counts have not moved, and
/// then shows in the same test that the alert can be answered.
///
/// What Android's Back and VoiceOver's escape gesture do is stood in for by
/// `handlePopRoute`, the message both engines send when nothing in the
/// semantics tree takes the gesture (I08's widget test, from the source).
final _open = exampleOpener(c09AlertDialog);

const _good = ['good-material'];
const _bad = [
  'bad-unnamed',
  'bad-focus-on-delete',
  'bad-dialog-role',
  'bad-cupertino',
];
const _all = [..._good, ..._bad];

/// The examples whose alert puts keyboard focus on Cancel as it opens.
const _focusOnCancel = ['good-material', 'bad-unnamed', 'bad-dialog-role'];

/// The examples whose alert is Material's and answers the keyboard.
const _material = [..._focusOnCancel, 'bad-focus-on-delete'];

const _title = 'Delete 3 photos?';
const _message = 'They will be removed from Ridge loop and cannot be restored.';

/// Checked as Android and as iOS: `AlertDialog`'s own name depends on the
/// platform (material/dialog.dart: "Alert" on Android, none on iOS).
final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c09-$slug-$part';

int _deleted(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'count'));

int _cancelled(WidgetTester tester, String slug) =>
    countOf(tester, _id(slug, 'cancelled'));

/// Whether the alert is shown: its two buttons are on the screen.
bool _shown(String slug) =>
    byId(_id(slug, 'cancel')).evaluate().isNotEmpty &&
    byId(_id(slug, 'delete')).evaluate().isNotEmpty;

/// Where keyboard focus is: 'back', a part of the example ('open',
/// 'cancel', 'delete'), 'alert' when it is on the alert's route and on no
/// control there, 'screen' when it is on the example's screen and on no
/// control, or 'none'.
String _stop(WidgetTester tester, String slug) {
  const parts = ['open', 'cancel', 'delete'];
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
  final route = ModalRoute.of(context);
  if (route is PopupRoute) return 'alert';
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

/// Opens the example, tabs to Delete photos (Back first), and presses
/// Enter.
Future<void> _showByKeyboard(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  expect(await _tabs(tester, slug, 2), ['back', 'open']);
  await _key(tester, LogicalKeyboardKey.enter);
  expect(_shown(slug), isTrue, reason: 'Enter on Delete photos shows it');
}

/// Expects the alert closed on the example's screen with the counts at
/// [deleted] and [cancelled], and keyboard focus back on Delete photos.
void _expectClosed(
  WidgetTester tester,
  String slug, {
  required int deleted,
  required int cancelled,
}) {
  expect(_shown(slug), isFalse, reason: 'the alert is still shown');
  expect(byId(_id(slug, 'count')), findsOneWidget, reason: 'the screen left');
  expect(_deleted(tester, slug), deleted, reason: 'deleted');
  expect(_cancelled(tester, slug), cancelled, reason: 'cancelled');
  expect(_stop(tester, slug), 'open');
}

List<SemanticsData> _withRole(WidgetTester tester, SemanticsRole role) =>
    semanticsNodes(tester).where((d) => d.role == role).toList();

/// The route's name as the Android and iOS engines read it: the label of
/// the first node, depth first, that names a route, under the last node
/// that scopes one; null when none does.
String? _routeName(WidgetTester tester) {
  final root = tester
      .binding
      .renderViews
      .first
      .owner!
      .semanticsOwner!
      .rootSemanticsNode!;
  SemanticsNode? last;
  void scopes(SemanticsNode n) {
    if (n.getSemanticsData().flagsCollection.scopesRoute) last = n;
    n.visitChildren((c) {
      scopes(c);
      return true;
    });
  }

  scopes(root);
  String? name;
  void names(SemanticsNode n) {
    final d = n.getSemanticsData();
    if (d.flagsCollection.namesRoute && d.label.isNotEmpty) {
      name = d.label;
      return;
    }
    n.visitChildren((c) {
      if (name == null) names(c);
      return name == null;
    });
  }

  if (last != null) names(last!);
  return name;
}

/// The identifiers of the example's parts that are in the semantics tree.
Set<String> _partsInTree(WidgetTester tester, String slug) => {
  for (final d in semanticsNodes(tester))
    if (d.identifier.startsWith('c09-$slug-'))
      d.identifier.substring('c09-$slug-'.length),
};

void main() {
  test('the technique has the examples named in the spec', () {
    expect(c09AlertDialog.examples.map((e) => e.slug), _all);
    expect(_good, [
      for (final e in c09AlertDialog.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    expect(c09AlertDialog.examples.where((e) => e.isCustomSolution), isEmpty);
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), with '
            'and without the alert shown', (tester) async {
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
      testWidgets('$slug: its button, the counts, and the alert\'s title, '
          'message and buttons; Delete deletes and Cancel cancels', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        final open = dataById(_id(slug, 'open'));
        expect(open.label, 'Delete photos');
        expect(open.flagsCollection.isButton, isTrue);
        expect(_deleted(tester, slug), 0);
        expect(_cancelled(tester, slug), 0);
        expect(_shown(slug), isFalse);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        for (final (part, name) in [
          ('cancel', 'Cancel'),
          ('delete', 'Delete'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name, reason: part);
          expect(data.flagsCollection.isButton, isTrue, reason: part);
        }
        expect(dataById(_id(slug, 'message')).label, _message);
        await tester.tap(byId(_id(slug, 'delete')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_deleted(tester, slug), 1);
        expect(_cancelled(tester, slug), 0);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'cancel')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(_deleted(tester, slug), 1);
        expect(_cancelled(tester, slug), 1);
        handle.dispose();
      });

      // S05 R5: the title is a heading, level 2, in every example.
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

      // Every alert is a route: its barrier takes the screen behind out of
      // the semantics tree while it is shown.
      testWidgets('$slug: the screen behind the alert leaves the semantics '
          'tree while it is shown, and comes back', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'count', 'cancelled']),
        );
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final parts = _partsInTree(tester, slug);
        expect(parts, containsAll(['title', 'message', 'cancel', 'delete']));
        expect(parts.intersection({'open', 'count', 'cancelled'}), isEmpty);
        expect(
          semanticsNodes(tester).where((d) => d.label == 'Ridge loop photos'),
          isEmpty,
        );
        await tester.tap(byId(_id(slug, 'cancel')));
        await tester.pumpAndSettle();
        expect(
          _partsInTree(tester, slug),
          containsAll(['open', 'count', 'cancelled']),
        );
        handle.dispose();
      });
    }
  });

  group('role and name (4.1.2)', () {
    // The good example, and bad-focus-on-delete, which differs only in
    // focus: one node has the alert dialog role, and the route's name, as
    // the engines read it, is the title, on Android and on iOS. The name is
    // AlertDialog's own: semanticLabel, on a node of its own inside the
    // alert's, with no role (FL-721: on the web that node, not the alert, is
    // named). The test identifier's Semantics adds no node: it is on the
    // alert's. Written to fail when Flutter moves the name to the alert.
    for (final slug in ['good-material', 'bad-focus-on-delete']) {
      testWidgets('$slug: one node with the alert dialog role, and '
          "AlertDialog's own node inside it names the route by the title", (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        final alert = dataById(_id(slug, 'dialog'));
        expect(alert.role, SemanticsRole.alertDialog);
        expect(alert.label, '');
        expect(alert.flagsCollection.namesRoute, isFalse);
        expect(_withRole(tester, SemanticsRole.alertDialog), hasLength(1));
        expect(_withRole(tester, SemanticsRole.dialog), isEmpty);
        final naming = semanticsNodes(tester)
            .where((d) => d.flagsCollection.namesRoute)
            .toList();
        expect(naming, hasLength(1));
        expect(naming.single.label, _title);
        expect(naming.single.role, SemanticsRole.none);
        expect(naming.single.flagsCollection.scopesRoute, isTrue);
        expect(_routeName(tester), _title);
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect: AlertDialog's own name. The alert's node has the role and
    // no name; the route is named "Alert" on Android, and by nothing on iOS
    // (material/dialog.dart). Written to fail when AlertDialog names its
    // route by its title.
    testWidgets('bad-unnamed: the alert\'s node has no name, and the route '
        'is named "Alert" on Android and by nothing on iOS', (tester) async {
      const slug = 'bad-unnamed';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final alert = dataById(_id(slug, 'dialog'));
      expect(alert.role, SemanticsRole.alertDialog);
      expect(alert.label, '');
      expect(alert.flagsCollection.namesRoute, isFalse);
      expect(
        _routeName(tester),
        defaultTargetPlatform == TargetPlatform.iOS ? isNull : 'Alert',
      );
      // The positive control, in the same test: the title is there, as the
      // heading it is in every example.
      expect(dataById(_id(slug, 'title')).label, _title);
      handle.dispose();
    }, variant: _platforms);

    // The defect: the dialog role, not the alert dialog role. The name is
    // the title, as in good-material.
    testWidgets('bad-dialog-role: the dialog role, named by the title, and '
        'no node with the alert dialog role', (tester) async {
      const slug = 'bad-dialog-role';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final alert = dataById(_id(slug, 'dialog'));
      expect(alert.role, SemanticsRole.dialog);
      expect(alert.label, _title);
      expect(_withRole(tester, SemanticsRole.alertDialog), isEmpty);
      expect(_routeName(tester), _title);
      handle.dispose();
    }, variant: _platforms);

    // bad-cupertino's alert, as CupertinoAlertDialog makes it: the alert
    // dialog role, named "Alert" on every platform (FL-700).
    testWidgets('bad-cupertino: the alert dialog role, named "Alert"', (
      tester,
    ) async {
      const slug = 'bad-cupertino';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await tester.tap(byId(_id(slug, 'open')));
      await tester.pumpAndSettle();
      final alerts = _withRole(tester, SemanticsRole.alertDialog);
      expect(alerts, hasLength(1));
      expect(alerts.single.label, 'Alert');
      expect(_routeName(tester), 'Alert');
      handle.dispose();
    }, variant: _platforms);
  });

  group('keyboard (2.4.3, 2.1.1, 2.1.2)', () {
    // APG: focus goes to the least destructive choice. Space at once
    // presses Cancel, and nothing is deleted.
    for (final slug in _focusOnCancel) {
      testWidgets('$slug: Enter opens the alert with focus on Cancel; Tab '
          'and Shift+Tab go round its two buttons', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(_stop(tester, slug), 'cancel');
        expect(await _tabs(tester, slug, 4), [
          'delete',
          'cancel',
          'delete',
          'cancel',
        ]);
        expect(await _tabs(tester, slug, 4, shift: true), [
          'delete',
          'cancel',
          'delete',
          'cancel',
        ]);
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: Space at once cancels; nothing is deleted', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        await _key(tester, LogicalKeyboardKey.space);
        _expectClosed(tester, slug, deleted: 0, cancelled: 1);
        handle.dispose();
      });
    }

    // The defect: focus starts on Delete, and the first Enter deletes.
    // Written to fail when focus starts anywhere else. The positive control
    // in the same test: from Delete photos again, Shift+Tab reaches Cancel,
    // which keeps them.
    testWidgets('bad-focus-on-delete: Enter opens the alert with focus on '
        'Delete, and Enter at once deletes', (tester) async {
      const slug = 'bad-focus-on-delete';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(_stop(tester, slug), 'delete');
      await _key(tester, LogicalKeyboardKey.enter);
      _expectClosed(tester, slug, deleted: 1, cancelled: 0);
      await _key(tester, LogicalKeyboardKey.enter);
      expect(_shown(slug), isTrue);
      expect(await _tabs(tester, slug, 1, shift: true), ['cancel']);
      await _key(tester, LogicalKeyboardKey.enter);
      _expectClosed(tester, slug, deleted: 1, cancelled: 1);
      handle.dispose();
    }, variant: _platforms);

    for (final slug in _material) {
      testWidgets('$slug: Escape closes the alert as Cancel does, and focus '
          'goes back to Delete photos', (tester) async {
        final handle = tester.ensureSemantics();
        await _showByKeyboard(tester, slug);
        expect(await _key(tester, LogicalKeyboardKey.escape), isTrue);
        _expectClosed(tester, slug, deleted: 0, cancelled: 1);
        handle.dispose();
      }, variant: _platforms);
    }

    // The defect (FL-440, FL-480): keyboard focus is on the alert's route
    // and no key reaches an action: Tab finds nothing, Enter and Space do
    // nothing, and Escape is not handled. A second later it is still shown
    // and nothing was counted. Then, in the same test, the positive
    // control: a tap on Cancel answers it.
    testWidgets('bad-cupertino: no key answers the alert or closes it', (
      tester,
    ) async {
      const slug = 'bad-cupertino';
      final handle = tester.ensureSemantics();
      await _showByKeyboard(tester, slug);
      expect(_stop(tester, slug), 'alert');
      expect(await _tabs(tester, slug, 3), ['alert', 'alert', 'alert']);
      expect(await _tabs(tester, slug, 2, shift: true), ['alert', 'alert']);
      for (final key in [
        LogicalKeyboardKey.enter,
        LogicalKeyboardKey.space,
        LogicalKeyboardKey.escape,
      ]) {
        await _key(tester, key);
        await tester.pump(const Duration(seconds: 1));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue, reason: '${key.keyLabel} closed it');
        expect(_stop(tester, slug), 'alert');
      }
      expect(await _key(tester, LogicalKeyboardKey.escape), isFalse);
      expect(_deleted(tester, slug), 0);
      expect(_cancelled(tester, slug), 0);
      await tester.tap(byId(_id(slug, 'cancel')));
      await tester.pumpAndSettle();
      _expectClosed(tester, slug, deleted: 0, cancelled: 1);
      handle.dispose();
    }, variant: _platforms);
  });

  group('Back and VoiceOver\'s escape gesture', () {
    // As the engines send them when nothing in the semantics tree takes the
    // gesture: the route on top, the alert's, is popped, as Cancel.
    for (final slug in _all) {
      testWidgets('$slug: the pop the engines send closes the alert as '
          'Cancel does', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tester.tap(byId(_id(slug, 'open')));
        await tester.pumpAndSettle();
        expect(_shown(slug), isTrue);
        expect(await tester.binding.handlePopRoute(), isTrue);
        await tester.pumpAndSettle();
        expect(_shown(slug), isFalse);
        expect(byId(_id(slug, 'count')), findsOneWidget);
        expect(_deleted(tester, slug), 0);
        expect(_cancelled(tester, slug), 1);
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('large text', () {
    for (final slug in _all) {
      testWidgets('$slug does not overflow at 200% text on a phone, with '
          'the alert shown', (tester) async {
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
    Future<void> show(WidgetTester tester, Widget alert) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: Builder(
              builder: (context) => TextButton(
                onPressed: () =>
                    showDialog<void>(context: context, builder: (_) => alert),
                child: const Text('Open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
    }

    // FL-721: AlertDialog named by its title on the web too, with the
    // documented Semantics round it as well as semanticLabel, has two nodes
    // that name the route by the title: the alert's, and AlertDialog's own
    // inside it, with no role, which the web engine makes a named group
    // (VoiceOver announced that group, not the alert dialog). Written to
    // fail when AlertDialog stops adding it.
    testWidgets('FL-721: AlertDialog(semanticLabel:) adds a second node that '
        'names the route, inside the named alert', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        Semantics(
          namesRoute: true,
          label: 'Title',
          child: AlertDialog(
            semanticLabel: 'Title',
            title: const Text('Title'),
            content: const Text('Message'),
          ),
        ),
      );
      final naming = semanticsNodes(tester)
          .where((d) => d.flagsCollection.namesRoute && d.label == 'Title')
          .toList();
      expect(naming, hasLength(2));
      expect(naming.map((d) => d.role).toSet(), {
        SemanticsRole.alertDialog,
        SemanticsRole.none,
      });
      // The positive control, FL-721's workaround (not built as an
      // example): the same parts in Dialog(semanticsRole:) have one.
      await tester.pumpWidget(const SizedBox());
      await show(
        tester,
        Semantics(
          namesRoute: true,
          label: 'Title',
          child: const Dialog(
            semanticsRole: SemanticsRole.alertDialog,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [Text('Title'), Text('Message')],
            ),
          ),
        ),
      );
      expect(
        semanticsNodes(tester).where((d) => d.flagsCollection.namesRoute),
        hasLength(1),
      );
      handle.dispose();
    });

    // FL-720, the part a widget test can see: a hint given to the node that
    // names the alert is in the tree, as is a message that names the route;
    // on the web neither becomes the alert's description while the alert
    // names itself (the web tests and the probe).
    testWidgets('FL-720: the naming node keeps a hint, and a message can '
        'name the route too', (tester) async {
      final handle = tester.ensureSemantics();
      await show(
        tester,
        Semantics(
          namesRoute: true,
          label: 'Title',
          hint: 'Message',
          child: AlertDialog(
            semanticLabel: 'Title',
            title: const Text('Title'),
            content: Semantics(namesRoute: true, child: const Text('Message')),
          ),
        ),
      );
      final alerts = _withRole(tester, SemanticsRole.alertDialog);
      expect(alerts, hasLength(1));
      expect(alerts.single.label, 'Title');
      expect(alerts.single.hint, 'Message');
      expect(
        semanticsNodes(tester)
            .where((d) => d.flagsCollection.namesRoute && d.label == 'Message'),
        hasLength(1),
      );
      handle.dispose();
    });
  });
}
