import 'dart:ui' show CheckedState, Tristate;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/techniques/c15_menubar/c15_menubar.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C15 Menubar (docs/specs/C15-menubar.md).
///
/// Every stop is named: after each key the test finds the one node whose
/// semantics say it has keyboard focus. Which menus are open is read from
/// the items on the screen. The keyboard is checked as Android, iOS, macOS
/// and Linux, since accelerators depend on the platform. What Back does is
/// stood in for by `handlePopRoute`, the message the engines send (I08).
final _openScreen = exampleOpener(c15Menubar);

/// Opens the example [slug] and, with its button, the page that has the bar.
Future<void> _open(
  WidgetTester tester,
  String slug, {
  Brightness brightness = Brightness.light,
  double textScale = 1,
}) async {
  await _openScreen(tester, slug, brightness: brightness, textScale: textScale);
  await _openPage(tester, slug);
}

Future<void> _openPage(WidgetTester tester, String slug) async {
  final button = byId(_id(slug, 'open')).hitTestable();
  await tester.ensureVisible(byId(_id(slug, 'open')).last);
  await tester.pumpAndSettle();
  await tester.tap(button);
  await tester.pumpAndSettle();
  expect(byId(_id(slug, 'status')).hitTestable(), findsWidgets);
}

const _good = ['good-shortcut', 'good-accelerators'];
const _bad = ['bad-no-shortcut', 'bad-accelerators-only'];
const _all = [..._good, ..._bad];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
  TargetPlatform.macOS,
  TargetPlatform.linux,
});

final _phones = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

/// Whether Alt and a letter reach an accelerator: Flutter turns them off on
/// iOS and macOS, and on Android the letter does not match (FL-952).
bool get _hasAccelerators => defaultTargetPlatform == TargetPlatform.linux;

String _id(String slug, String part) => 'c15-$slug-$part';

const _tab = LogicalKeyboardKey.tab;
const _f10 = LogicalKeyboardKey.f10;
const _down = LogicalKeyboardKey.arrowDown;
const _up = LogicalKeyboardKey.arrowUp;
const _left = LogicalKeyboardKey.arrowLeft;
const _right = LogicalKeyboardKey.arrowRight;
const _escape = LogicalKeyboardKey.escape;
const _enter = LogicalKeyboardKey.enter;
const _space = LogicalKeyboardKey.space;

String _last(WidgetTester tester, String slug) => tester
    .widget<Text>(
      find.descendant(
        of: byId(_id(slug, 'status')),
        matching: find.byType(Text),
      ),
    )
    .data!
    .split(': ')
    .last;

/// The menus on the screen, by an item of each: 'file', 'export', 'view'.
List<String> _openMenus(String slug) => [
  for (final (menu, item) in [
    ('file', 'new'),
    ('export', 'pdf'),
    ('view', 'grid'),
  ])
    if (byId(_id(slug, item)).evaluate().isNotEmpty) menu,
];

/// Where keyboard focus is: 'back', a part of the example, or 'none'.
String _stop(WidgetTester tester, String slug) {
  final focused = semanticsNodes(tester)
      .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
      .toList();
  if (focused.isEmpty) return 'none';
  expect(focused, hasLength(1), reason: 'nodes with keyboard focus');
  final d = focused.single;
  final prefix = _id(slug, '');
  if (d.identifier.startsWith(prefix)) {
    return d.identifier.substring(prefix.length);
  }
  return d.tooltip == 'Back' ? 'back' : 'other: ${d.label} ${d.tooltip}';
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await tester.pumpAndSettle();
}

/// Opens the page of [slug] in a `Navigator` between two buttons, Above and
/// Below, whose routes say [directional] of the arrow keys at their edge.
Future<void> _openBetween(
  WidgetTester tester,
  String slug, {
  TraversalEdgeBehavior directional = TraversalEdgeBehavior.stop,
}) async {
  final example = c15Menubar.examples.firstWhere((e) => e.slug == slug);
  await tester.pumpWidget(
    MaterialApp(
      home: Scaffold(
        body: Column(
          children: [
            TextButton(onPressed: () {}, child: const Text('Above')),
            Expanded(
              child: Navigator(
                routeDirectionalTraversalEdgeBehavior: directional,
                onGenerateRoute: (_) => MaterialPageRoute<void>(
                  builder: (context) =>
                      Scaffold(body: example.builder(context)),
                ),
              ),
            ),
            TextButton(onPressed: () {}, child: const Text('Below')),
          ],
        ),
      ),
    ),
  );
  await _openPage(tester, slug);
}

/// Alt held, and then [key]. As Android the letter comes as the emulator was
/// seen to send it, with no character (FL-952;
/// docs/evidence/probes/c15/android-tree-round3.txt). A test that leaves the
/// character to `sendKeyEvent` has "f" there, and the accelerators work in it
/// as they do not on a device.
Future<void> _alt(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyDownEvent(LogicalKeyboardKey.altLeft);
  await tester.pump();
  await tester.sendKeyEvent(
    key,
    character: defaultTargetPlatform == TargetPlatform.android ? '' : null,
  );
  await tester.sendKeyUpEvent(LogicalKeyboardKey.altLeft);
  await tester.pumpAndSettle();
}

/// The stop after each of [count] presses of Tab with Shift held.
Future<List<String>> _backStops(
  WidgetTester tester,
  String slug,
  int count,
) async {
  await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
  final stops = await _stops(tester, slug, List.filled(count, _tab));
  await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
  return stops;
}

/// The stop after each of [keys].
Future<List<String>> _stops(
  WidgetTester tester,
  String slug,
  List<LogicalKeyboardKey> keys,
) async => [
  for (final key in keys)
    await _key(tester, key).then((_) => _stop(tester, slug)),
];

/// Opens [slug] and puts keyboard focus on Share, the control after the bar.
Future<void> _openOnShare(WidgetTester tester, String slug) async {
  await _open(tester, slug);
  await tester.ensureVisible(byId(_id(slug, 'file')));
  await tester.pumpAndSettle();
  await tabTo(tester, _id(slug, 'next'));
  await tester.pumpAndSettle();
}

/// As [_openOnShare], then F10: File open, with focus on File.
Future<void> _openMenusByF10(WidgetTester tester, String slug) async {
  await _openOnShare(tester, slug);
  await _key(tester, _f10);
  expect(_openMenus(slug), ['file'], reason: 'F10 opens File');
  expect(_stop(tester, slug), 'file');
}

/// Shadows as a device draws them: by default a test draws a solid black
/// line in place of each, and the open menu's falls on its button.
Future<void> _realShadows(Future<void> Function() body) async {
  debugDisableShadows = false;
  try {
    await body();
  } finally {
    debugDisableShadows = true;
  }
}

/// What is drawn on the button that holds [finder], or is it, and two pixels
/// round it, as the screen shows it. Call it with [_realShadows] set.
Future<List<Color>> _pixels(WidgetTester tester, Finder finder) async {
  final button = find
      .ancestor(of: finder, matching: find.byType(TextButton))
      .evaluate();
  final box = button.isEmpty
      ? find.descendant(of: finder, matching: find.byType(TextButton))
      : find.ancestor(of: finder, matching: find.byType(TextButton)).first;
  final rect = tester
      .getRect(button.isEmpty && box.evaluate().isEmpty ? finder : box)
      .inflate(2);
  final view = tester.binding.renderViews.single;
  final layer = view.debugLayer! as OffsetLayer;
  return (await tester.runAsync(() async {
    // The root layer scales by the device pixel ratio.
    final ratio = tester.view.devicePixelRatio;
    final image = await layer.toImage(
      Rect.fromLTRB(
        rect.left * ratio,
        rect.top * ratio,
        rect.right * ratio,
        rect.bottom * ratio,
      ),
    );
    final bytes = (await image.toByteData())!;
    image.dispose();
    return [
      for (var i = 0; i < bytes.lengthInBytes; i += 4)
        Color.fromARGB(
          bytes.getUint8(i + 3),
          bytes.getUint8(i),
          bytes.getUint8(i + 1),
          bytes.getUint8(i + 2),
        ),
    ];
  }))!;
}

/// The highest contrast of a pixel that changed against what it was before.
double _contrast(List<Color> before, List<Color> after) {
  expect(after, hasLength(before.length));
  var most = 1.0;
  for (final (i, b) in before.indexed) {
    if (b == after[i]) continue;
    final (x, y) = (b.computeLuminance(), after[i].computeLuminance());
    final ratio = x > y ? (x + .05) / (y + .05) : (y + .05) / (x + .05);
    if (ratio > most) most = ratio;
  }
  return most;
}

/// Whether a semantics node says something acts as a button.
bool _isButton(SemanticsData d) => d.flagsCollection.isButton;

void main() {
  group('the guidelines', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name}), closed '
            'and with each menu open', (tester) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          Future<void> check() async {
            for (final guideline in [
              androidTapTargetGuideline,
              iOSTapTargetGuideline,
              labeledTapTargetGuideline,
            ]) {
              await expectLater(tester, meetsGuideline(guideline));
            }
            // The contrast check counts disabled text (FL-009): Close may
            // fail it, and nothing else.
            final contrast = await textContrastGuideline.evaluate(tester);
            final failing = RegExp(r'SemanticsNode#(\d+)')
                .allMatches(contrast.reason ?? '')
                .map((m) => int.parse(m[1]!));
            expect(failing, [
              if (_openMenus(slug).contains('file'))
                nodeById(_id(slug, 'close')).evaluate().single.id,
            ], reason: contrast.reason);
          }

          await check();
          for (final menu in ['file', 'view']) {
            await tester.ensureVisible(byId(_id(slug, menu)));
            await tester.pumpAndSettle();
            await tester.tap(byId(_id(slug, menu)));
            await tester.pumpAndSettle();
            expect(_openMenus(slug), contains(menu));
            await check();
          }
          handle.dispose();
        });
      }

      testWidgets('$slug: at 200% text on a 320 by 640 screen nothing '
          'overflows, and every item is on the screen and chosen by a tap', (
        tester,
      ) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        for (final (path, command) in [
          (['file', 'new'], 'New'),
          (['file', 'export', 'pdf'], 'PDF'),
          (['file', 'export', 'text'], 'Plain text'),
          (['file', 'print'], 'Print'),
          (['view', 'grid'], 'Grid on'),
          (['view', 'small'], 'Small'),
          (['view', 'large'], 'Large'),
        ]) {
          for (final part in path) {
            if (part == path.first) {
              await tester.ensureVisible(byId(_id(slug, part)));
              await tester.pumpAndSettle();
            }
            final box = tester.getRect(byId(_id(slug, part)));
            expect(box.left, greaterThanOrEqualTo(0), reason: part);
            expect(box.right, lessThanOrEqualTo(320), reason: part);
            expect(box.bottom, lessThanOrEqualTo(640), reason: part);
            await tester.tap(byId(_id(slug, part)));
            await tester.pumpAndSettle();
          }
          expect(_last(tester, slug), command);
          expect(tester.takeException(), isNull);
        }
      });
    }
  });

  group('what each example exposes (4.1.2)', () {
    for (final slug in _all) {
      testWidgets(
        '$slug: the bar is a named node with no role; its buttons and items '
        'say no role (FL-023), and what state they have',
        (tester) async {
          await _open(tester, slug);
          final bar = dataById(_id(slug, 'bar'));
          expect(bar.label, 'Plan menus');
          expect(bar.role, SemanticsRole.none);
          await tester.ensureVisible(byId(_id(slug, 'file')));
          await tester.pumpAndSettle();
          for (final (part, name) in [('file', 'File'), ('view', 'View')]) {
            final d = dataById(_id(slug, part));
            expect(d.label, name);
            expect(d.role, SemanticsRole.none);
            expect(_isButton(d), isFalse, reason: '$part as a phone');
            expect(d.flagsCollection.isExpanded, Tristate.isFalse);
            expect(d.hasAction(SemanticsAction.tap), isTrue);
          }
          // Nothing on the screen has any of the five menu roles.
          void noMenuRoles() {
            for (final d in semanticsNodes(tester)) {
              expect(d.role.name.toLowerCase(), isNot(contains('menu')));
            }
          }

          await tester.tap(byId(_id(slug, 'file')));
          await tester.pumpAndSettle();
          noMenuRoles();
          expect(
            dataById(_id(slug, 'file')).flagsCollection.isExpanded,
            Tristate.isTrue,
          );
          final item = dataById(_id(slug, 'new'));
          expect(item.label, 'New');
          expect(_isButton(item), isFalse);
          final export = dataById(_id(slug, 'export'));
          expect(export.label, 'Export');
          expect(_isButton(export), isFalse);
          expect(export.flagsCollection.isExpanded, Tristate.isFalse);
          final close = dataById(_id(slug, 'close'));
          expect(close.label, 'Close');
          expect(close.flagsCollection.isEnabled, Tristate.isFalse);
          expect(close.hasAction(SemanticsAction.tap), isFalse);
          // The page behind an open menu stays in the tree: a menu is not
          // modal.
          expect(dataById(_id(slug, 'next')).label, 'Share');

          await tester.tap(byId(_id(slug, 'view')));
          await tester.pumpAndSettle();
          expect(_openMenus(slug), ['view']);
          noMenuRoles();
          final grid = dataById(_id(slug, 'grid'));
          expect(grid.label, 'Grid');
          expect(grid.flagsCollection.isChecked, CheckedState.isFalse);
          expect(grid.flagsCollection.isInMutuallyExclusiveGroup, isFalse);
          for (final (part, name, checked) in [
            ('small', 'Small', CheckedState.isTrue),
            ('large', 'Large', CheckedState.isFalse),
          ]) {
            final d = dataById(_id(slug, part));
            expect(d.label, name);
            expect(d.flagsCollection.isChecked, checked);
            expect(d.flagsCollection.isInMutuallyExclusiveGroup, isTrue);
          }
        },
        variant: _phones,
      );
    }

    // Off the web an open menu is sent to the screen reader under the node
    // that its button's overlay hangs from, and not at all if that node is
    // merged into another (FL-669). The examples had `TestId`, a
    // `MergeSemantics`, round each `SubmenuButton` at first, and on Android
    // TalkBack found no item; no other check here saw it.
    for (final slug in _all) {
      testWidgets('$slug: no menu hangs from a node that is merged away '
          '(FL-669)', (tester) async {
        await _open(tester, slug);
        await tester.ensureVisible(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        // The node each overlay hangs from, by the button inside it.
        final merged = <String, bool>{};
        List<String> visit(SemanticsNode n) {
          final inside = [n.identifier];
          n.visitChildren((c) {
            inside.addAll(visit(c));
            return true;
          });
          if (n.traversalParentIdentifier != null) {
            for (final part in ['file', 'view', 'export']) {
              if (inside.contains(_id(slug, part))) {
                merged[part] = n.isMergedIntoParent;
              }
            }
          }
          return inside;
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
        expect(merged, {'file': false, 'view': false, 'export': false});
      }, variant: _phones);
    }
  });

  group('the way in from the keyboard (2.1.1)', () {
    for (final slug in _all) {
      // The bar's buttons take no keyboard focus while it is closed
      // (FL-945). Written to fail when they do.
      testWidgets('$slug: Tab goes past the closed bar, both ways (FL-945)', (
        tester,
      ) async {
        await _open(tester, slug);
        // Two whole rounds each way: nothing else takes focus.
        expect(await _stops(tester, slug, List.filled(5, _tab)), [
          'back',
          'next',
          'back',
          'next',
          'back',
        ]);
        expect(await _backStops(tester, slug, 5), [
          'next',
          'back',
          'next',
          'back',
          'next',
        ]);
        expect(_openMenus(slug), isEmpty);
      }, variant: _platforms);
    }

    for (final slug in _good) {
      testWidgets('$slug: F10 opens File with focus on it, F10 again closes '
          'it and focus goes back to Share', (tester) async {
        await _openMenusByF10(tester, slug);
        await _key(tester, _f10);
        expect(_openMenus(slug), isEmpty);
        expect(_stop(tester, slug), 'next');
      }, variant: _platforms);

      testWidgets('$slug: F10 opens File as soon as the screen is there, '
          'before anything has focus, and closes the bar from a menu', (
        tester,
      ) async {
        await _open(tester, slug);
        await _key(tester, _f10);
        expect(_openMenus(slug), ['file']);
        expect(await _stops(tester, slug, [_down, _down, _right]), [
          'new',
          'export',
          'pdf',
        ]);
        expect(_openMenus(slug), ['file', 'export']);
        await _key(tester, _f10);
        expect(_openMenus(slug), isEmpty);
      }, variant: _platforms);

      testWidgets('$slug: F10 works on the page after focus was given up, '
          'after Escape, and after the route changed with no frame asked for; '
          'once the page is gone it does nothing', (tester) async {
        await _openOnShare(tester, slug);
        // As a tap outside a text field does.
        FocusManager.instance.primaryFocus!.unfocus();
        await tester.pumpAndSettle();
        expect(_stop(tester, slug), 'none');
        await _key(tester, _f10);
        expect(_stop(tester, slug), 'file');
        await _key(tester, _escape);
        expect(_stop(tester, slug), 'none');
        final route = ModalRoute.of(tester.element(byId(_id(slug, 'status'))))!;
        route.addLocalHistoryEntry(LocalHistoryEntry());
        await tester.pump();
        // No frame between here and the key.
        expect(tester.binding.hasScheduledFrame, isFalse);
        await tester.sendKeyEvent(_f10);
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file']);
        await _key(tester, _f10);
        await tester.binding.handlePopRoute(); // The entry.
        await tester.binding.handlePopRoute(); // The page.
        await tester.pumpAndSettle();
        expect(byId(_id(slug, 'status')), findsNothing);
        await _key(tester, _f10);
        expect(_openMenus(slug), isEmpty);
        expect(byId(_id(slug, 'open')).hitTestable(), findsOneWidget);
      }, variant: _platforms);

      testWidgets('$slug: F10 held opens the menus once; the next press '
          'closes them', (tester) async {
        await _openOnShare(tester, slug);
        await tester.sendKeyDownEvent(_f10);
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file'], reason: 'down');
        for (var i = 0; i < 3; i++) {
          await tester.sendKeyRepeatEvent(_f10);
          await tester.pumpAndSettle();
          expect(_openMenus(slug), ['file'], reason: 'repeat $i');
        }
        await tester.sendKeyUpEvent(_f10);
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file'], reason: 'up');
        await _key(tester, _f10);
        expect(_openMenus(slug), isEmpty);
      }, variant: _platforms);
    }

    for (final slug in _good) {
      testWidgets('$slug: F10 does nothing behind a dialog, and works again '
          'once it is closed', (tester) async {
        await _openOnShare(tester, slug);
        showDialog<void>(
          context: tester.element(byId(_id(slug, 'status'))),
          builder: (_) => AlertDialog(
            actions: [
              TextButton(
                autofocus: true,
                onPressed: () {},
                child: const Text('OK'),
              ),
            ],
          ),
        );
        await tester.pumpAndSettle();
        final focused = FocusManager.instance.primaryFocus;
        await _key(tester, _f10);
        expect(find.text('New', skipOffstage: false), findsNothing);
        // FL-953 is what these do without the page's own registrar.
        await _alt(tester, LogicalKeyboardKey.keyF);
        expect(find.text('New', skipOffstage: false), findsNothing);
        await _alt(tester, LogicalKeyboardKey.keyV);
        expect(find.text('Grid', skipOffstage: false), findsNothing);
        expect(FocusManager.instance.primaryFocus, focused);
        await _key(tester, _escape);
        expect(find.byType(AlertDialog), findsNothing);
        await _key(tester, _f10);
        expect(_openMenus(slug), ['file']);
        expect(_stop(tester, slug), 'file');
      }, variant: _platforms);
    }

    // Two pages with the same keys, one over the other, by push and Back and
    // by pushReplacement. `hitTestable` tells the page on top from the one it
    // covers, which `skipOffstage: false` finds too.
    for (final slug in _good) {
      Finder anywhere(String part) =>
          find.byKey(ValueKey<String>(_id(slug, part)), skipOffstage: false);
      testWidgets('$slug: a second page with its own bar over this one: F10, '
          'and Alt with F and V, open the one on top, and this one again after '
          'Back', (tester) async {
        await _openOnShare(tester, slug);
        final example = c15Menubar.examples.firstWhere((e) => e.slug == slug);
        final navigator = Navigator.of(
          tester.element(byId(_id(slug, 'status'))),
        );
        Future<void> onTop(String how) async {
          await _key(tester, _f10);
          expect(anywhere('new'), findsOneWidget, reason: how);
          expect(byId(_id(slug, 'new')).hitTestable(), findsOneWidget);
          await _key(tester, _f10);
          expect(anywhere('new'), findsNothing, reason: how);
          if (slug == 'good-accelerators' && _hasAccelerators) {
            for (final (key, item) in [
              (LogicalKeyboardKey.keyF, 'new'),
              (LogicalKeyboardKey.keyV, 'grid'),
            ]) {
              await _alt(tester, key);
              expect(anywhere(item), findsOneWidget, reason: how);
              expect(byId(_id(slug, item)).hitTestable(), findsOneWidget);
              await _key(tester, _escape);
            }
          }
        }

        navigator.push(
          MaterialPageRoute<void>(
            builder: (context) => Scaffold(body: example.builder(context)),
          ),
        );
        await tester.pumpAndSettle();
        await _openPage(tester, slug);
        await onTop('pushed');
        navigator.pop();
        navigator.pop();
        await tester.pumpAndSettle();
        await onTop('after Back');
        navigator.pushReplacement(
          MaterialPageRoute<void>(
            builder: (context) => Scaffold(body: example.builder(context)),
          ),
        );
        await tester.pumpAndSettle();
        await _key(tester, _f10);
        expect(anywhere('new'), findsNothing, reason: 'the page is replaced');
        await _openPage(tester, slug);
        await onTop('after pushReplacement');
      }, variant: _platforms);

      testWidgets('$slug: in a Navigator inside the app, F10 and Alt with F do '
          'nothing behind a dialog of the app\'s own Navigator, nor from a '
          'control outside the page', (tester) async {
        final example = c15Menubar.examples.firstWhere((e) => e.slug == slug);
        await tester.pumpWidget(
          MaterialApp(
            home: Scaffold(
              body: Navigator(
                onGenerateRoute: (_) => MaterialPageRoute<void>(
                  builder: (context) =>
                      Scaffold(body: example.builder(context)),
                ),
              ),
              bottomNavigationBar: TextButton(
                onPressed: () {},
                child: const Text('Outside'),
              ),
            ),
          ),
        );
        await _openPage(tester, slug);
        await _key(tester, _f10);
        expect(_openMenus(slug), ['file']);
        await _key(tester, _f10);
        final context = tester.element(byId(_id(slug, 'status')));
        expect(
          Navigator.of(context),
          isNot(Navigator.of(context, rootNavigator: true)),
        );
        showDialog<void>(
          context: context,
          builder: (_) => const AlertDialog(content: Text('A dialog')),
        );
        await tester.pumpAndSettle();
        await _key(tester, _f10);
        await _alt(tester, LogicalKeyboardKey.keyF);
        expect(anywhere('new'), findsNothing);
        await _key(tester, _escape);
        expect(find.text('A dialog'), findsNothing);
        await _key(tester, _f10);
        expect(_openMenus(slug), ['file']);
        await _key(tester, _f10);
        // Tab is not held in the page: from Share it goes to Outside.
        await tabTo(tester, _id(slug, 'next'));
        await _key(tester, _tab);
        expect(_stop(tester, slug), 'other: Outside ');
        await _key(tester, _f10);
        await _alt(tester, LogicalKeyboardKey.keyF);
        expect(anywhere('new'), findsNothing);
      }, variant: _platforms);
    }

    // The good pages' own scope has to let keys out as the route says.
    // `bad-no-shortcut` is the same page without that scope: what it does is
    // what Flutter does, and the good ones have to do the same. They do but
    // for an arrow key where the route says `parentScope`, which Flutter
    // itself never does for arrow keys: the scope, as large as the page, is
    // then what the key finds below the last control, and focus is back where
    // it was. Without the scope the first press finds the inner Navigator,
    // which is no control, and the second the button after it.
    for (final slug in [..._good, 'bad-no-shortcut']) {
      for (final (edge, down) in [
        (TraversalEdgeBehavior.stop, ['next', 'next']),
        (TraversalEdgeBehavior.closedLoop, ['back', 'next']),
        (TraversalEdgeBehavior.leaveFlutterView, ['none', 'back']),
        (
          TraversalEdgeBehavior.parentScope,
          slug == 'bad-no-shortcut'
              ? ['none', 'other: Below ']
              : ['next', 'next'],
        ),
      ]) {
        testWidgets('$slug: Down at the last control, ${edge.name}', (
          tester,
        ) async {
          await _openBetween(tester, slug, directional: edge);
          await tabTo(tester, _id(slug, 'next'));
          expect(await _stops(tester, slug, [_down, _down]), down);
        }, variant: _platforms);
      }

      testWidgets('$slug: what the route says of Tab at the edge can change '
          'while focus stays on the page', (tester) async {
        await _openBetween(tester, slug);
        // The route's scope, whose field the route sets and which tells
        // nobody: the outermost one inside the inner Navigator.
        final page = tester.element(byId(_id(slug, 'status')));
        final route = FocusScope.of(page).ancestors
            .followedBy([FocusScope.of(page)])
            .whereType<FocusScopeNode>()
            .singleWhere(
              (node) =>
                  '${node.debugLabel}'.contains('_ModalScopeState') &&
                  Navigator.maybeOf(node.context!) == Navigator.of(page),
            );
        for (final (edge, next) in [
          (TraversalEdgeBehavior.closedLoop, 'back'),
          (TraversalEdgeBehavior.stop, 'next'),
          (TraversalEdgeBehavior.leaveFlutterView, 'none'),
          (TraversalEdgeBehavior.closedLoop, 'back'),
          (TraversalEdgeBehavior.parentScope, 'other: Below '),
        ]) {
          await tabTo(tester, _id(slug, 'next'));
          route.traversalEdgeBehavior = edge;
          await _key(tester, _tab);
          expect(_stop(tester, slug), next, reason: edge.name);
        }
      }, variant: _platforms);
    }

    // Both pages stay built. What the doc says of tabs: a hidden page's bar
    // does not open, and the page that comes into view hears F10 once focus
    // is in it, here after one Tab.
    testWidgets('both good pages kept in an IndexedStack: F10 opens the bar of '
        'the tab that has focus, never the hidden one', (tester) async {
      late StateSetter set;
      var index = 0;
      await tester.pumpWidget(
        MaterialApp(
          home: StatefulBuilder(
            builder: (_, setState) {
              set = setState;
              return IndexedStack(
                index: index,
                children: [
                  for (final slug in _good)
                    Navigator(
                      onGenerateRoute: (_) => MaterialPageRoute<void>(
                        builder: (context) => Scaffold(
                          body: c15Menubar.examples
                              .firstWhere((e) => e.slug == slug)
                              .builder(context),
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        ),
      );
      List<String> open() => [
        for (final slug in _good)
          if (find
              .byKey(ValueKey<String>(_id(slug, 'new')), skipOffstage: false)
              .evaluate()
              .isNotEmpty)
            slug,
      ];
      await _openPage(tester, _good[0]);
      await _key(tester, _f10);
      expect(open(), [_good[0]]);
      await _key(tester, _escape);
      set(() => index = 1);
      await tester.pumpAndSettle();
      await _openPage(tester, _good[1]);
      await _key(tester, _f10);
      expect(open(), [_good[1]]);
      await _key(tester, _escape);
      set(() => index = 0);
      await tester.pumpAndSettle();
      await _key(tester, _f10);
      expect(open(), isEmpty);
      await _key(tester, _tab);
      await _key(tester, _f10);
      expect(open(), [_good[0]]);
    }, variant: _platforms);

    // FL-953, Flutter's own: the labels give their letters to the app's
    // registrar, which is round every page. Written to fail when a covered
    // bar no longer takes them. With a registrar of the page's own it does
    // not, which is the control and the workaround.
    for (final own in [false, true]) {
      testWidgets(
        'MenuAcceleratorLabels ${own ? 'in a registrar of the '
                  'page\'s own: Alt and F do not open' : 'by themselves: Alt '
                  'and F open'} the bar behind a dialog and under another page '
        '(FL-953)',
        (tester) async {
          Widget page(String item) {
            final body = FocusScope(
              autofocus: true,
              child: Scaffold(
                body: MenuBar(
                  children: [
                    SubmenuButton(
                      menuChildren: [
                        MenuItemButton(
                          onPressed: () {},
                          child: MenuAcceleratorLabel(item),
                        ),
                      ],
                      child: const MenuAcceleratorLabel('&File'),
                    ),
                  ],
                ),
              ),
            );
            return own ? ShortcutRegistrar(child: body) : body;
          }

          List<String> open() => [
            for (final item in ['First', 'Second'])
              if (find.text(item, skipOffstage: false).evaluate().isNotEmpty)
                item,
          ];
          await tester.pumpWidget(MaterialApp(home: page('First')));
          await tester.pumpAndSettle();
          await _alt(tester, LogicalKeyboardKey.keyF);
          expect(open(), ['First']);
          await _key(tester, _escape);
          final navigator = tester.state<NavigatorState>(
            find.byType(Navigator),
          );
          showDialog<void>(
            context: navigator.context,
            builder: (_) => const AlertDialog(content: Text('A dialog')),
          );
          await tester.pumpAndSettle();
          await _alt(tester, LogicalKeyboardKey.keyF);
          expect(open(), own ? isEmpty : ['First'], reason: 'behind a dialog');
          navigator.pop();
          await tester.pumpAndSettle();
          await _key(tester, _escape);
          navigator.push(
            MaterialPageRoute<void>(builder: (_) => page('Second')),
          );
          await tester.pumpAndSettle();
          await _alt(tester, LogicalKeyboardKey.keyF);
          expect(open(), [own ? 'Second' : 'First'], reason: 'two pages');
          expect(tester.takeException(), isNull);
        },
        variant: TargetPlatformVariant.only(TargetPlatform.linux),
      );
    }

    testWidgets('good-accelerators: Alt and F, Alt and V open a menu where '
        'they work, as Linux, and nothing as Android, iOS and macOS', (
      tester,
    ) async {
      const slug = 'good-accelerators';
      await _openOnShare(tester, slug);
      await _alt(tester, LogicalKeyboardKey.keyV);
      expect(_openMenus(slug), _hasAccelerators ? ['view'] : isEmpty);
      expect(_stop(tester, slug), _hasAccelerators ? 'view' : 'next');
      if (_hasAccelerators) {
        await _alt(tester, LogicalKeyboardKey.keyG);
        expect(_last(tester, slug), 'Grid on');
        expect(_openMenus(slug), isEmpty);
        await _alt(tester, LogicalKeyboardKey.keyF);
        expect(_openMenus(slug), ['file']);
      }
    }, variant: _platforms);

    // The defect: no key opens the bar, on any platform. A tap does.
    testWidgets('bad-no-shortcut: no key opens the menus; a tap does', (
      tester,
    ) async {
      const slug = 'bad-no-shortcut';
      await _openOnShare(tester, slug);
      for (final key in [_f10, _left, _right, _up, _down]) {
        await _key(tester, key);
        expect(_openMenus(slug), isEmpty, reason: key.keyLabel);
      }
      await _alt(tester, LogicalKeyboardKey.keyF);
      expect(_openMenus(slug), isEmpty, reason: 'Alt and F');
      await tester.tap(byId(_id(slug, 'file')));
      await tester.pumpAndSettle();
      expect(_openMenus(slug), ['file']);
      expect(_stop(tester, slug), 'file');
    }, variant: _platforms);

    // The defect: as Android, iOS and macOS no key opens the bar. As Linux
    // Alt and F does, so there the example has no defect.
    testWidgets('bad-accelerators-only: no key opens the menus as Android, '
        'iOS and macOS; Alt and F does as Linux', (tester) async {
      const slug = 'bad-accelerators-only';
      await _openOnShare(tester, slug);
      await _key(tester, _f10);
      expect(_openMenus(slug), isEmpty);
      await _alt(tester, LogicalKeyboardKey.keyF);
      expect(_openMenus(slug), _hasAccelerators ? ['file'] : isEmpty);
      expect(_stop(tester, slug), _hasAccelerators ? 'file' : 'next');
    }, variant: _platforms);
  });

  group('keyboard focus can be seen (FL-430)', () {
    for (final slug in _all) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug (${brightness.name}): what focus draws on the '
            'button that opens the page, Back, File, each kind of item and '
            'Share is 3:1 or more', (tester) async {
          await _realShadows(() async {
            Finder at(String part) => byId(_id(slug, part));
            await _openScreen(tester, slug, brightness: brightness);
            await tester.ensureVisible(at('open'));
            await tester.pumpAndSettle();
            final openButton = await _pixels(tester, at('open'));
            await tabTo(tester, _id(slug, 'open'));
            await tester.pumpAndSettle();
            expect(
              _contrast(openButton, await _pixels(tester, at('open'))),
              greaterThanOrEqualTo(3),
              reason: 'the button that opens the page',
            );
            await _openPage(tester, slug);
            final back = await _pixels(tester, find.byType(BackButton));
            await _key(tester, _tab);
            expect(_stop(tester, slug), 'back');
            expect(
              _contrast(back, await _pixels(tester, find.byType(BackButton))),
              greaterThanOrEqualTo(3),
              reason: 'Back',
            );
            await tester.ensureVisible(at('file'));
            await tester.pumpAndSettle();
            final share = await _pixels(tester, at('next'));
            final file = await _pixels(tester, at('file'));
            await tabTo(tester, _id(slug, 'next'));
            await tester.pumpAndSettle();
            expect(
              _contrast(share, await _pixels(tester, at('next'))),
              greaterThanOrEqualTo(3),
              reason: 'Share',
            );
            tester.semantics.tap(nodeById(_id(slug, 'file')));
            await tester.pumpAndSettle();
            expect(_stop(tester, slug), 'file');
            expect(
              _contrast(file, await _pixels(tester, at('file'))),
              greaterThanOrEqualTo(3),
              reason: 'File',
            );
            Future<void> items(List<String> parts) async {
              final before = [
                for (final part in parts) await _pixels(tester, at(part)),
              ];
              for (final (i, part) in parts.indexed) {
                await _key(tester, _down);
                expect(_stop(tester, slug), part);
                expect(
                  _contrast(before[i], await _pixels(tester, at(part))),
                  greaterThanOrEqualTo(3),
                  reason: part,
                );
              }
            }

            await items(['new', 'export', 'print']);
            await _key(tester, _up);
            await _key(tester, _up);
            await _key(tester, _right);
            expect(_stop(tester, slug), 'view');
            await items(['grid', 'small', 'large']);
          });
        });
      }
    }
  });

  group('the keyboard in the open menus', () {
    for (final slug in _good) {
      testWidgets('$slug: Right and Left go along the bar and round, opening '
          'each menu', (tester) async {
        await _openMenusByF10(tester, slug);
        for (final (key, menu) in [
          (_right, 'view'),
          (_right, 'file'),
          (_left, 'view'),
          (_left, 'file'),
        ]) {
          await _key(tester, key);
          expect(_stop(tester, slug), menu);
          expect(_openMenus(slug), [menu]);
        }
      }, variant: _platforms);

      testWidgets('$slug: Down and Up move in a menu and stop at its ends; '
          'the disabled Close is passed over (FL-949)', (tester) async {
        await _openMenusByF10(tester, slug);
        expect(
          await _stops(tester, slug, [_down, _down, _down, _down, _up, _up]),
          ['new', 'export', 'print', 'print', 'export', 'new'],
        );
      }, variant: _platforms);

      testWidgets('$slug: Right goes into a menu in a menu, Left out of it, '
          'and Right from an item to the next menu of the bar', (tester) async {
        await _openMenusByF10(tester, slug);
        expect(
          await _stops(tester, slug, [_down, _down, _right, _down, _left]),
          ['new', 'export', 'pdf', 'text', 'export'],
        );
        await _key(tester, _up);
        await _key(tester, _right);
        expect(_stop(tester, slug), 'view');
        expect(_openMenus(slug), ['view']);
      }, variant: _platforms);

      for (final (key, name) in [(_enter, 'Enter'), (_space, 'Space')]) {
        testWidgets('$slug: $name chooses an item, a checkbox item and a '
            'radio item, closes the menus, and focus goes back to Share', (
          tester,
        ) async {
          await _openMenusByF10(tester, slug);
          await _stops(tester, slug, [_down, key]);
          expect(_last(tester, slug), 'New');
          expect(_openMenus(slug), isEmpty);
          expect(_stop(tester, slug), 'next');

          await _stops(tester, slug, [_f10, _right, _down, key]);
          expect(_last(tester, slug), 'Grid on');
          expect(_openMenus(slug), isEmpty);
          await _stops(tester, slug, [_f10, _right, _down, _down, _down, key]);
          expect(_last(tester, slug), 'Large');
          expect(_stop(tester, slug), 'next');
        }, variant: _platforms);
      }

      // APG: Escape closes the menu that has focus and goes back to its
      // parent item. Flutter closes every menu (FL-948).
      testWidgets('$slug: Escape closes every menu, from the bar and from a '
          'menu in a menu, and focus goes back to Share (FL-948)', (
        tester,
      ) async {
        await _openMenusByF10(tester, slug);
        await _key(tester, _escape);
        expect(_openMenus(slug), isEmpty);
        expect(_stop(tester, slug), 'next');
        expect(await _stops(tester, slug, [_f10, _down, _down, _right]), [
          'file',
          'new',
          'export',
          'pdf',
        ]);
        await _key(tester, _escape);
        expect(_openMenus(slug), isEmpty);
        expect(_stop(tester, slug), 'next');
        expect(_last(tester, slug), 'none');
      }, variant: _platforms);

      // APG: Tab leaves the bar and closes it (FL-781); Home and End go to
      // the first and last item (FL-782).
      testWidgets('$slug: Tab stays in the bar and in an open menu (FL-781); '
          'Home and End do nothing (FL-782)', (tester) async {
        await _openMenusByF10(tester, slug);
        expect(await _stops(tester, slug, [_tab, _tab, _tab]), [
          'view',
          'file',
          'view',
        ]);
        expect(_openMenus(slug), ['view']);
        expect(await _backStops(tester, slug, 3), ['file', 'view', 'file']);
        expect(_openMenus(slug), ['file']);
        await _key(tester, _down);
        expect(await _stops(tester, slug, List.filled(4, _tab)), [
          'export',
          'print',
          'new',
          'export',
        ]);
        expect(await _backStops(tester, slug, 4), [
          'new',
          'print',
          'export',
          'new',
        ]);
        // From the middle item, so that either would be seen to move.
        await _key(tester, _down);
        for (final key in [LogicalKeyboardKey.home, LogicalKeyboardKey.end]) {
          await _key(tester, key);
          expect(_stop(tester, slug), 'export', reason: key.keyLabel);
          expect(_openMenus(slug), ['file', 'export'], reason: key.keyLabel);
        }
        await _key(tester, _down);
        expect(_stop(tester, slug), 'print');
      }, variant: _platforms);

      // APG: Enter on a menu of the bar opens it on its first item.
      testWidgets('$slug: Enter on File, which is open, closes it', (
        tester,
      ) async {
        await _openMenusByF10(tester, slug);
        await _key(tester, _enter);
        expect(_openMenus(slug), isEmpty);
        expect(_stop(tester, slug), 'next');
      }, variant: _platforms);
    }
  });

  group('a tap, a screen reader and Back', () {
    for (final slug in _all) {
      testWidgets('$slug: the tap action on File opens it with focus on File, '
          'and on an item chooses it', (tester) async {
        await _open(tester, slug);
        await tester.ensureVisible(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        tester.semantics.tap(nodeById(_id(slug, 'file')));
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file']);
        expect(_stop(tester, slug), 'file');
        tester.semantics.tap(nodeById(_id(slug, 'export')));
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file', 'export']);
        tester.semantics.tap(nodeById(_id(slug, 'text')));
        await tester.pumpAndSettle();
        expect(_last(tester, slug), 'Plain text');
        expect(_openMenus(slug), isEmpty);
      }, variant: _phones);

      testWidgets('$slug: a tap outside closes the menus and chooses nothing', (
        tester,
      ) async {
        await _open(tester, slug);
        await tester.ensureVisible(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file']);
        await tester.tapAt(
          tester.getTopRight(byId(_id(slug, 'bar'))) + const Offset(-8, -12),
        );
        await tester.pumpAndSettle();
        expect(_openMenus(slug), isEmpty);
        expect(_last(tester, slug), 'none');
      });

      testWidgets('$slug: Back leaves the screen with a menu open (FL-481)', (
        tester,
      ) async {
        await _open(tester, slug);
        await tester.ensureVisible(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        await tester.tap(byId(_id(slug, 'file')));
        await tester.pumpAndSettle();
        expect(_openMenus(slug), ['file']);
        await tester.binding.handlePopRoute();
        await tester.pumpAndSettle();
        expect(byId(_id(slug, 'status')), findsNothing);
        expect(byId(_id(slug, 'open')).hitTestable(), findsOneWidget);
      }, variant: _phones);
    }
  });

  // What Flutter's own widgets do that the examples keep clear of, or that
  // does not open the bar: the cases docs/flutter-limitations.md records.
  // Each is written to fail when Flutter changes.
  for (final m3 in [true, false]) {
    group('MenuBar by itself, Material ${m3 ? 3 : 2}', () {
      /// A button, Before, and under it a bar of File (New, and Export with
      /// PDF and Plain text) and View (Zoom), and Help, an item of the bar, when [help].
      Future<void> pump(
        WidgetTester tester, {
        MenuController? bar,
        MenuController? file,
        FocusNode? fileFocus,
        bool help = false,
      }) async {
        await tester.pumpWidget(
          MaterialApp(
            theme: ThemeData(useMaterial3: m3),
            home: Scaffold(
              body: Column(
                children: [
                  TextButton(
                    autofocus: true,
                    onPressed: () {},
                    child: const Text('Before'),
                  ),
                  MenuBar(
                    controller: bar,
                    children: [
                      SubmenuButton(
                        controller: file,
                        focusNode: fileFocus,
                        menuChildren: [
                          MenuItemButton(
                            onPressed: () {},
                            child: const Text('New'),
                          ),
                          SubmenuButton(
                            menuChildren: [
                              for (final text in ['PDF', 'Plain text'])
                                MenuItemButton(
                                  onPressed: () {},
                                  child: Text(text),
                                ),
                            ],
                            child: const Text('Export'),
                          ),
                        ],
                        child: const Text('File'),
                      ),
                      SubmenuButton(
                        menuChildren: [
                          MenuItemButton(
                            onPressed: () {},
                            child: const Text('Zoom'),
                          ),
                        ],
                        child: const Text('View'),
                      ),
                      if (help)
                        MenuItemButton(
                          onPressed: () {},
                          child: const Text('Help'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        );
        await tester.pumpAndSettle();
      }

      /// The label of the node with keyboard focus.
      String focus(WidgetTester tester) =>
          semanticsNodes(tester)
              .where((d) => d.flagsCollection.isFocused == Tristate.isTrue)
              .map((d) => d.label)
              .join(' and ');

      testWidgets('MenuBar.controller.open() and a request for File\'s focus '
          'node do nothing to a closed bar; File\'s own controller opens it '
          '(FL-945)', (tester) async {
        final bar = MenuController();
        final file = MenuController();
        final node = FocusNode();
        addTearDown(node.dispose);
        await pump(tester, bar: bar, file: file, fileFocus: node);
        expect(focus(tester), 'Before');
        // Tab round: Before is the only stop, so the bar is none.
        await _key(tester, _tab);
        expect(focus(tester), 'Before');
        bar.open();
        await tester.pumpAndSettle();
        expect(find.text('New'), findsNothing);
        node.requestFocus();
        await tester.pumpAndSettle();
        expect(focus(tester), 'Before');
        expect(find.text('New'), findsNothing);
        file.open();
        await tester.pumpAndSettle();
        expect(find.text('New'), findsOneWidget);
        expect(focus(tester), 'File');
        // The node is File's own, and takes focus once the bar is open.
        expect(node.hasFocus, isTrue);
      }, variant: _platforms);

      testWidgets('an arrow key that goes to an item in the bar itself closes '
          'the bar, and focus goes back to Before (FL-946)', (tester) async {
        final file = MenuController();
        await pump(tester, file: file, help: true);
        file.open();
        await tester.pumpAndSettle();
        await _key(tester, _right);
        expect(focus(tester), 'View');
        await _key(tester, _right);
        expect(focus(tester), 'Before');
        expect(find.text('Zoom'), findsNothing);
      }, variant: _platforms);

      testWidgets('Down from Export, the last item, goes into its open menu '
          '(FL-950)', (tester) async {
        final file = MenuController();
        await pump(tester, file: file);
        file.open();
        await tester.pumpAndSettle();
        await _key(tester, _down);
        await _key(tester, _down);
        expect(focus(tester), 'Export');
        expect(find.text('PDF'), findsOneWidget);
        await _key(tester, _down);
        expect(focus(tester), 'Plain text');
      }, variant: _platforms);

      testWidgets('the focus tint of a bar button and of an item is under 3:1 '
          '(FL-430)', (tester) async {
        await _realShadows(() async {
          final file = MenuController();
          await pump(tester, file: file);
          final closed = await _pixels(tester, find.text('File'));
          file.open();
          await tester.pumpAndSettle();
          expect(focus(tester), 'File');
          final item = await _pixels(tester, find.text('New'));
          expect(
            _contrast(closed, await _pixels(tester, find.text('File'))),
            inExclusiveRange(1.05, 3),
          );
          await _key(tester, _down);
          expect(focus(tester), 'New');
          expect(
            _contrast(item, await _pixels(tester, find.text('New'))),
            inExclusiveRange(1.05, 3),
          );
        });
      });

      // The control for the next test, and its workaround: no other item has
      // focus.
      testWidgets('a tap on a menu in a menu opens it while focus is on the '
          'bar', (tester) async {
        final file = MenuController();
        await pump(tester, file: file);
        file.open();
        await tester.pumpAndSettle();
        expect(focus(tester), 'File');
        await tester.tap(find.text('Export'));
        await tester.pumpAndSettle();
        expect(focus(tester), 'Export');
        expect(find.text('PDF'), findsOneWidget);
      }, variant: _platforms);

      testWidgets('a tap on a menu in a menu closes it again while another '
          'item has focus; a second tap opens it (FL-947)', (tester) async {
        final file = MenuController();
        await pump(tester, file: file);
        file.open();
        await tester.pumpAndSettle();
        await _key(tester, _down);
        expect(focus(tester), 'New');
        await tester.tap(find.text('Export'));
        await tester.pumpAndSettle();
        expect(focus(tester), 'Export');
        expect(find.text('PDF'), findsNothing);
        await tester.tap(find.text('Export'));
        await tester.pumpAndSettle();
        expect(find.text('PDF'), findsOneWidget);
      }, variant: _platforms);
    });
  }
}
