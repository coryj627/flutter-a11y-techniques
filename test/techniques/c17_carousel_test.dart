import 'dart:ui' show Tristate;

import 'package:flutter/foundation.dart' show defaultTargetPlatform;
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/c17_carousel/c17_carousel.dart';
import 'package:flutter_a11y_techniques/techniques/c17_carousel/examples.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for C17 Carousel (docs/specs/C17-carousel.md).
///
/// Which slide is shown is read from the semantics tree ("seen": every
/// recipe that has a node there), and compared with the text "Slide 2 of 5".
/// A keyboard stop is read from Flutter's focus as well as from the tree,
/// since a stop with no node is what FL-864 is about.
///
/// The tests run as Android and as iOS. What a browser makes of it (roles,
/// the live region's text) is in web_tests/c17_carousel.spec.js.
final _open = exampleOpener(c17Carousel);

const _good = ['good-widgets', 'good-material'];
const _bad = [
  'bad-no-stop',
  'bad-swipe-only',
  'bad-dots-only',
  'bad-tappable-slides',
];
const _pressable = ['good-widgets', 'good-material', 'bad-tappable-slides'];

final _platforms = TargetPlatformVariant({
  TargetPlatform.android,
  TargetPlatform.iOS,
});

String _id(String slug, String part) => 'c17-$slug-$part';

/// The slides of which the semantics tree has anything, the name, the text or
/// the button, by number: "2", or "2+3" for two.
String _seen() => [
  for (final (i, (name, text)) in recipes.indexed)
    if (find.semantics
        .byPredicate(
          (n) =>
              n.label.startsWith(name) ||
              n.label == text ||
              n.label == 'Save $name',
        )
        .evaluate()
        .isNotEmpty)
      '${i + 1}',
].join('+');

/// The slide that is shown, after checking that the text says the same.
String _shown(WidgetTester tester, String slug) {
  final seen = _seen();
  expect(
    dataById(_id(slug, 'position')).label,
    'Slide $seen of 5',
    reason: 'the slide in the tree is $seen',
  );
  return seen;
}

/// What Flutter's keyboard focus is on: the text of the button, "Back", or
/// "ink well" for a stop with no text of its own.
String _stop(WidgetTester tester) {
  final focus = FocusManager.instance.primaryFocus!;
  final context = focus.context!;
  final texts = <String>[];
  void visit(Element e) {
    final w = e.widget;
    if (w is Text) texts.add(w.semanticsLabel ?? w.data ?? '');
    e.visitChildren(visit);
  }

  (context as Element).visitChildren(visit);
  if (texts.length == 1) return texts.single;
  if (context.findAncestorWidgetOfExactType<BackButton>() != null) {
    return 'Back';
  }
  return 'ink well';
}

/// The stops of one whole round of Tab, from Back.
Future<List<String>> _round(WidgetTester tester) async {
  await _tabTo(tester, 'Back');
  final stops = ['Back'];
  for (var i = 0; i < 12; i++) {
    await _key(tester, LogicalKeyboardKey.tab);
    final stop = _stop(tester);
    if (stop == 'Back') return stops;
    stops.add(stop);
  }
  fail('Tab did not come back to Back: $stops');
}

Future<void> _key(WidgetTester tester, LogicalKeyboardKey key) async {
  await tester.sendKeyEvent(key);
  await _settle(tester);
}

Future<void> _tabTo(WidgetTester tester, String name) async {
  for (var i = 0; i < 12; i++) {
    await _key(tester, LogicalKeyboardKey.tab);
    if (_stop(tester) == name) return;
  }
  fail('Tab did not reach $name');
}

Future<void> _press(WidgetTester tester, String slug, String button) async {
  await tester.tap(byId(_id(slug, button)));
  await _settle(tester);
}

/// The scroll view of the slides, which is sideways.
Finder _view() => find.byWidgetPredicate(
  (w) =>
      w is Scrollable &&
      axisDirectionToAxis(w.axisDirection) == Axis.horizontal,
);

/// Goes on until nothing moves, by 16 ms a frame, as a phone at 60 frames a
/// second does. `pumpAndSettle`'s own 100 ms made a view that is laid out
/// again while it moves stop on the wrong slide (FL-865).
Future<void> _settle(WidgetTester tester) =>
    tester.pumpAndSettle(const Duration(milliseconds: 16));

/// A finger's swipe over six tenths of the view, in 12 moves: to the next
/// slide with -1, to the one before with 1.
Future<void> _swipe(WidgetTester tester, int direction) async {
  final view = tester.getRect(_view());
  await tester.timedDragFrom(
    Offset(view.center.dx, view.bottom - 24),
    Offset(direction * 0.6 * view.width, 0),
    const Duration(milliseconds: 200),
  );
  await _settle(tester);
}

/// A tall screen, [width] wide, so that no example has to be scrolled.
void _tall(WidgetTester tester, {double width = 400, double ratio = 1}) {
  tester.view.devicePixelRatio = ratio;
  tester.view.physicalSize = Size(width * ratio, 1600 * ratio);
  addTearDown(tester.view.reset);
}

SemanticsNode _node(String label) => find.semantics
    .byPredicate(
      (n) => !n.isMergedIntoParent && n.getSemanticsData().label == label,
    )
    .evaluate()
    .single;

bool _focusable(SemanticsData d) =>
    d.flagsCollection.isFocused != Tristate.none;

void main() {
  test('the technique has the examples named in the spec, none custom', () {
    final examples = c17Carousel.examples;
    expect(examples.map((e) => e.slug), [..._good, ..._bad]);
    expect([
      for (final e in examples)
        if (e.kind == ExampleKind.good) e.slug,
    ], _good);
    expect(examples.where((e) => e.isCustomSolution), isEmpty);
  });

  test('the web is a limitation, by its id; Android and iOS apply', () {
    final web = c17Carousel.platforms[AppPlatform.web]!;
    expect(web.applicability, Applicability.limitation);
    expect(web.note, contains('FL-860'));
    for (final p in [AppPlatform.android, AppPlatform.ios]) {
      expect(c17Carousel.platforms[p]!.applicability, Applicability.applies);
    }
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          _tall(tester);
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug at 200% text, 320 by 640: nothing overflows, every '
          'slide can be shown, and its Save scrolled to and pressed', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(320, 640);
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
        for (final (i, (name, _)) in recipes.indexed) {
          expect(_shown(tester, slug), '${i + 1}');
          final save = find.text('Save').hitTestable();
          // Both the page and the slide have to scroll here: the slide's own
          // scroll view has more than it shows.
          final inner = tester
              .stateList<ScrollableState>(
                find.descendant(of: _view(), matching: find.byType(Scrollable)),
              )
              .last
              .position;
          expect(inner.maxScrollExtent, greaterThan(0), reason: name);
          await tester.ensureVisible(
            find.descendant(
              of: find.ancestor(
                of: find.text(name),
                matching: find.byType(RecipeSlide),
              ),
              matching: find.text('Save'),
            ),
          );
          await _settle(tester);
          await tester.tap(save);
          await _settle(tester);
          expect(dataById(_id(slug, 'saved')).label, 'Saved: $name');
          await tester.ensureVisible(byId(_id(slug, 'next')));
          await _settle(tester);
          await _press(tester, slug, 'next');
        }
        expect(_shown(tester, slug), '1');
        expect(tester.takeException(), isNull);
        handle.dispose();
      });
    }
  });

  group('names and roles', () {
    for (final slug in [..._good, 'bad-no-stop', 'bad-tappable-slides']) {
      testWidgets('$slug: the carousel is a group named by its visible label; '
          'the buttons are buttons; the position is text', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        expect(dataById(_id(slug, 'carousel')).label, 'Recipes of the week');
        expect(find.text('Recipes of the week'), findsOneWidget);
        for (final (part, name) in [
          ('previous', 'Previous slide'),
          ('next', 'Next slide'),
        ]) {
          final data = dataById(_id(slug, part));
          expect(data.label, name);
          expect(data.flagsCollection.isButton, isTrue);
          expect(data.hasAction(SemanticsAction.tap), isTrue);
        }
        expect(_shown(tester, slug), '1');
        expect(
          dataById(_id(slug, 'position')).flagsCollection.isLiveRegion,
          slug != 'bad-no-stop',
        );
        handle.dispose();
      });
    }

    for (final slug in _good) {
      testWidgets('$slug: each slide is a group named by its visible title, '
          'with the text and Save inside, and is the only one in the tree', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (name, text) in recipes) {
          final group = _node(name);
          final inside = <String>[];
          group.visitChildren((child) {
            inside.add(child.getSemanticsData().label);
            return true;
          });
          expect(inside, [text, 'Save $name']);
          expect(
            group.getSemanticsData().hasAction(SemanticsAction.tap),
            false,
          );
          expect(_seen(), hasLength(1));
          await _press(tester, slug, 'next');
        }
        handle.dispose();
      });
    }
  });

  group('the buttons', () {
    for (final slug in _pressable) {
      testWidgets('$slug: Next goes through the five slides and round, and '
          'Previous back; the focused button is never disabled', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (button, name, slides) in [
          ('next', 'Next slide', ['2', '3', '4', '5', '1', '2']),
          ('previous', 'Previous slide', ['1', '5', '4', '3', '2', '1']),
        ]) {
          await _tabTo(tester, name);
          for (final (i, slide) in slides.indexed) {
            await _key(
              tester,
              i.isEven ? LogicalKeyboardKey.enter : LogicalKeyboardKey.space,
            );
            expect(_shown(tester, slug), slide);
            expect(_stop(tester), name, reason: 'focus stays on the button');
            expect(
              dataById(_id(slug, button)).flagsCollection.isEnabled,
              Tristate.isTrue,
            );
          }
        }
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: the position is changed once for a press, to the '
          'slide asked for, while the view still moves and round the ends', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (button, expected) in [
          ('next', '2'),
          ('next', '3'),
          ('next', '4'),
          ('next', '5'),
          ('next', '1'),
          ('previous', '5'),
          ('previous', '4'),
        ]) {
          final before = dataById(_id(slug, 'position')).label;
          await tester.tap(byId(_id(slug, button)));
          final said = <String>[before];
          for (var i = 0; i < 30; i++) {
            await tester.pump(const Duration(milliseconds: 20));
            final now = dataById(_id(slug, 'position')).label;
            if (now != said.last) said.add(now);
          }
          expect(said, [before, 'Slide $expected of 5']);
        }
        handle.dispose();
      });

      testWidgets('$slug: two presses at once say 2, then 3, and never go '
          'back', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        final said = <String>[];
        void read() {
          final now = dataById(_id(slug, 'position')).label;
          if (said.isEmpty || now != said.last) said.add(now);
        }

        read();
        await tester.tap(byId(_id(slug, 'next')));
        await tester.pump(const Duration(milliseconds: 60));
        read();
        await tester.tap(byId(_id(slug, 'next')));
        for (var i = 0; i < 40; i++) {
          await tester.pump(const Duration(milliseconds: 20));
          read();
        }
        expect(said, ['Slide 1 of 5', 'Slide 2 of 5', 'Slide 3 of 5']);
        await _settle(tester);
        expect(_shown(tester, slug), '3');
        handle.dispose();
      });
    }

    for (final (name, features) in [
      (
        'disableAnimations',
        const FakeAccessibilityFeatures(disableAnimations: true),
      ),
      ('reduceMotion', const FakeAccessibilityFeatures(reduceMotion: true)),
    ]) {
      testWidgets('good-widgets: with $name the new slide is there at once', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await openExample(
          tester,
          c17Carousel,
          'good-widgets',
          accessibilityFeatures: features,
        );
        await tester.tap(byId(_id('good-widgets', 'next')));
        await tester.pump();
        await tester.pump();
        expect(_shown(tester, 'good-widgets'), '2');
        for (var i = 0; i < 20; i++) {
          await tester.pump(const Duration(milliseconds: 20));
          expect(_seen(), '2');
        }
        handle.dispose();
      });
    }

    testWidgets('good-widgets: without them it slides (the control)', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'good-widgets');
      await tester.tap(byId(_id('good-widgets', 'next')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(_seen(), '1+2');
      await _settle(tester);
      handle.dispose();
    });
  });

  group('a swipe and a screen reader\'s scroll', () {
    for (final slug in [..._pressable, 'bad-swipe-only']) {
      testWidgets('$slug: each moves one slide, and the position follows', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (direction, slide) in [
          (-1, '2'),
          (-1, '3'),
          (-1, '4'),
          (-1, '5'),
          (1, '4'),
          (1, '3'),
        ]) {
          await _swipe(tester, direction);
          expect(_shown(tester, slug), slide);
        }
        for (final (action, slide) in [
          (SemanticsAction.scrollLeft, '4'),
          (SemanticsAction.scrollRight, '3'),
        ]) {
          final node = find.semantics
              .byPredicate((n) => n.getSemanticsData().hasAction(action))
              .evaluate()
              .single;
          node.owner!.performAction(node.id, action);
          await _settle(tester);
          expect(_shown(tester, slug), slide);
        }
        handle.dispose();
      }, variant: _platforms);
    }

    for (final slug in _good) {
      testWidgets('$slug: at phone widths, 1080 pixels at 2.625 included, '
          'four swipes reach slide 5', (tester) async {
        final handle = tester.ensureSemantics();
        for (final (width, ratio) in [
          (320.0, 1.0),
          (1080 / 2.625, 2.625),
          (1080 / 2.625 + 32, 2.625),
          (402.0, 3.0),
          (800.0, 1.0),
        ]) {
          _tall(tester, width: width, ratio: ratio);
          await tester.pumpWidget(const SizedBox());
          await _open(tester, slug);
          for (final slide in ['2', '3', '4', '5']) {
            await _swipe(tester, -1);
            expect(_shown(tester, slug), slide, reason: '$width wide');
          }
        }
        handle.dispose();
      });
    }
  });

  group('the ends and a change of width', () {
    for (final slug in _good) {
      testWidgets('$slug: a swipe past either end stays, and the buttons go '
          'round: Next on slide 5, Previous on slide 1', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        await _swipe(tester, 1);
        expect(_shown(tester, slug), '1', reason: 'swiped back from slide 1');
        await _press(tester, slug, 'previous');
        expect(_shown(tester, slug), '5', reason: 'Previous on slide 1');
        await _swipe(tester, -1);
        expect(_shown(tester, slug), '5', reason: 'swiped on from slide 5');
        await _press(tester, slug, 'next');
        expect(_shown(tester, slug), '1', reason: 'Next on slide 5');
        await _swipe(tester, -1);
        expect(_shown(tester, slug), '2', reason: 'swiped on from slide 1');
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: when the width changes on any slide, slide, '
          'position and Tab order still agree, and the buttons go on from '
          'there', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (var slide = 0; slide < recipes.length; slide++) {
          for (final width in [812.0, 333.3, 1080 / 2.625]) {
            _tall(tester, width: width);
            await _settle(tester);
            expect(_shown(tester, slug), '${slide + 1}', reason: '$width wide');
            expect(await _round(tester), [
              'Back',
              'Previous slide',
              'Next slide',
              'Save ${recipes[slide].$1}',
            ]);
          }
          await _press(tester, slug, 'next');
          expect(_shown(tester, slug), '${(slide + 1) % 5 + 1}');
        }
        handle.dispose();
      });
    }
  });

  group('keyboard', () {
    for (final slug in _good) {
      testWidgets('$slug: Tab goes to Back, the two buttons and the shown '
          'slide\'s Save, on every slide, and Enter saves it', (tester) async {
        final handle = tester.ensureSemantics();
        _tall(tester);
        await _open(tester, slug);
        for (final (name, _) in recipes) {
          expect(await _round(tester), [
            'Back',
            'Previous slide',
            'Next slide',
            'Save $name',
          ]);
          await _tabTo(tester, 'Save $name');
          await _key(tester, LogicalKeyboardKey.enter);
          expect(dataById(_id(slug, 'saved')).label, 'Saved: $name');
          await _press(tester, slug, 'next');
        }
        handle.dispose();
      }, variant: _platforms);

      testWidgets('$slug: at 200% text Page Down scrolls the page from Next, '
          'and only the slide from its Save (the same as FL-821)', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(320, 640);
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        ScrollPosition page() => tester
            .stateList<ScrollableState>(find.byType(Scrollable))
            .first
            .position;
        ScrollPosition slide() => tester
            .stateList<ScrollableState>(
              find.descendant(of: _view(), matching: find.byType(Scrollable)),
            )
            .first
            .position;
        await _tabTo(tester, 'Next slide');
        var before = page().pixels;
        await _key(tester, LogicalKeyboardKey.pageDown);
        expect(page().pixels, greaterThan(before));
        expect(slide().pixels, 0);
        await _tabTo(tester, 'Save Lentil soup');
        before = page().pixels;
        final inSlide = slide().pixels;
        expect(inSlide, greaterThan(0), reason: 'Tab scrolled the slide');
        await _key(tester, LogicalKeyboardKey.pageUp);
        expect(slide().pixels, lessThan(inSlide));
        expect(page().pixels, before);
        for (var i = 0; i < 4; i++) {
          await _key(tester, LogicalKeyboardKey.pageDown);
        }
        expect(slide().pixels, slide().maxScrollExtent);
        expect(page().pixels, before, reason: 'the key does not go on');
        handle.dispose();
      }, variant: _platforms);
    }
  });

  group('bad examples', () {
    testWidgets('bad-no-stop: the slide changes every four seconds, on past '
        'the last, and no control stops it; good-widgets stays', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await _open(tester, 'bad-no-stop');
      expect(await _round(tester), [
        'Back',
        'Previous slide',
        'Next slide',
        'Save Lentil soup',
      ]);
      // The round of Tab took some of the first four seconds.
      final first = int.parse(_shown(tester, 'bad-no-stop'));
      for (var i = 1; i <= 6; i++) {
        await tester.pump(const Duration(seconds: 4));
        await tester.pumpAndSettle(
          const Duration(milliseconds: 20),
          EnginePhase.sendSemanticsUpdate,
          const Duration(seconds: 2),
        );
        expect(_shown(tester, 'bad-no-stop'), '${(first - 1 + i) % 5 + 1}');
      }
      await tester.pumpWidget(const SizedBox());

      await _open(tester, 'good-widgets');
      await tester.pump(const Duration(seconds: 12));
      await _settle(tester);
      expect(_shown(tester, 'good-widgets'), '1');
      handle.dispose();
    });

    testWidgets('bad-no-stop: it stands still when the platform asks for less '
        'motion', (tester) async {
      final handle = tester.ensureSemantics();
      _tall(tester);
      await openExample(
        tester,
        c17Carousel,
        'bad-no-stop',
        accessibilityFeatures: const FakeAccessibilityFeatures(
          reduceMotion: true,
        ),
      );
      await tester.pump(const Duration(seconds: 12));
      await tester.pump();
      expect(_shown(tester, 'bad-no-stop'), '1');
      handle.dispose();
    });

    testWidgets('bad-swipe-only: no button and no key changes the slide, from '
        'any stop; a swipe does', (tester) async {
      final handle = tester.ensureSemantics();
      const slug = 'bad-swipe-only';
      _tall(tester);
      await _open(tester, slug);
      expect(await _round(tester), ['Back', 'Save Lentil soup']);
      await _tabTo(tester, 'Save Lentil soup');
      for (final key in [
        LogicalKeyboardKey.arrowRight,
        LogicalKeyboardKey.arrowLeft,
        LogicalKeyboardKey.arrowDown,
        LogicalKeyboardKey.pageDown,
        LogicalKeyboardKey.pageUp,
        LogicalKeyboardKey.home,
        LogicalKeyboardKey.end,
        LogicalKeyboardKey.enter,
        LogicalKeyboardKey.space,
      ]) {
        await _tabTo(tester, 'Save Lentil soup');
        await _key(tester, key);
        expect(_shown(tester, slug), '1', reason: key.keyLabel);
      }
      // The control for the keys: the last two did press Save.
      expect(dataById(_id(slug, 'saved')).label, 'Saved: Lentil soup');
      await _swipe(tester, -1);
      expect(_shown(tester, slug), '2');
      handle.dispose();
    }, variant: _platforms);

    testWidgets('bad-dots-only: nothing in the tree says which slide is '
        'shown, before or after Next', (tester) async {
      final handle = tester.ensureSemantics();
      const slug = 'bad-dots-only';
      _tall(tester);
      await _open(tester, slug);
      expect(find.byType(TabPageSelectorIndicator), findsNWidgets(5));
      for (final slide in ['1', '2', '3']) {
        expect(_seen(), slide);
        expect(
          semanticsNodes(
            tester,
          ).where((d) => RegExp(r'\d of \d|Slide \d|Tab \d').hasMatch(d.label)),
          isEmpty,
        );
        await _press(tester, slug, 'next');
      }
      handle.dispose();
    });

    testWidgets('bad-tappable-slides: the slide is a node with a tap action '
        'and focus, no button; Tab stops on it and on the unseen next one, '
        'and pressing does nothing', (tester) async {
      final handle = tester.ensureSemantics();
      const slug = 'bad-tappable-slides';
      _tall(tester);
      await _open(tester, slug);
      final slide = _node('Lentil soup\n${recipes.first.$2}');
      final data = slide.getSemanticsData();
      expect(data.hasAction(SemanticsAction.tap), isTrue);
      expect(_focusable(data), isTrue);
      expect(data.flagsCollection.isButton, isFalse);
      // The control: a slide of good-material has neither.
      final labels = semanticsNodes(tester).map((d) => d.label).toList();
      slide.owner!.performAction(slide.id, SemanticsAction.tap);
      await _settle(tester);
      expect(await _round(tester), [
        'Back',
        'Previous slide',
        'Next slide',
        'ink well',
        'ink well',
      ]);
      await _tabTo(tester, 'ink well');
      await _key(tester, LogicalKeyboardKey.enter);
      await tester.tap(_view());
      await _settle(tester);
      expect(semanticsNodes(tester).map((d) => d.label), labels);

      await tester.pumpWidget(const SizedBox());
      await _open(tester, 'good-material');
      final good = _node('Lentil soup').getSemanticsData();
      expect(good.hasAction(SemanticsAction.tap), isFalse);
      expect(_focusable(good), isFalse);
      handle.dispose();
    }, variant: _platforms);
  });

  // Each of these fails when Flutter closes the gap.
  group('what the limitation entries say', () {
    /// Five slides with a button each in a view 379.4 wide (a Pixel's 411.4
    /// less the page's margins), then a button After.
    Future<void> pump(WidgetTester tester, Widget view) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(379.4, 640);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(const SizedBox());
      await tester.pumpWidget(
        MaterialApp(
          home: Material(
            child: Column(
              children: [
                SizedBox(height: 200, child: view),
                TextButton(onPressed: () {}, child: const Text('After')),
              ],
            ),
          ),
        ),
      );
      await _settle(tester);
    }

    List<Widget> slides([List<String>? log]) => [
      for (var i = 1; i <= 5; i++)
        Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: 90,
            height: 48,
            child: TextButton(
              onPressed: () => log?.add('$i'),
              child: Text('S$i'),
            ),
          ),
        ),
    ];

    String inTree() => [
      for (var i = 1; i <= 5; i++)
        if (find.semantics.byLabel('S$i').evaluate().isNotEmpty) '$i',
    ].join('+');

    /// One round of Tab, which starts at the first control.
    Future<List<String>> tabs(WidgetTester tester) async {
      final stops = <String>[];
      for (var i = 0; i < 7; i++) {
        await _key(tester, LogicalKeyboardKey.tab);
        stops.add(_stop(tester));
        if (stops.last == 'After') return stops;
      }
      return stops;
    }

    CarouselView weighted({
      CarouselController? controller,
      List<Widget>? children,
      bool enableSplash = false,
      List<int> weights = const [1],
    }) => CarouselView.weighted(
      controller: controller,
      flexWeights: weights,
      itemSnapping: true,
      enableSplash: enableSplash,
      padding: EdgeInsets.zero,
      children: children ?? slides(),
    );

    testWidgets('FL-861: neither view says how many slides it has', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      for (final view in [
        weighted(),
        CarouselView(itemExtent: 200, children: slides()),
        PageView(children: slides()),
      ]) {
        await pump(tester, view);
        final data = semanticsNodes(tester)
            .singleWhere((d) => d.hasAction(SemanticsAction.scrollLeft));
        expect(data.scrollChildCount, isNull);
      }
      // The control: two scroll views that take a count, made to stop at
      // whole slides by `PageScrollPhysics`.
      for (final view in [
        ListView(
          scrollDirection: Axis.horizontal,
          physics: const PageScrollPhysics(),
          itemExtent: 379.4,
          children: slides(),
        ),
        CustomScrollView(
          scrollDirection: Axis.horizontal,
          physics: const PageScrollPhysics(),
          semanticChildCount: 5,
          slivers: [
            SliverFillViewport(delegate: SliverChildListDelegate(slides())),
          ],
        ),
      ]) {
        await pump(tester, view);
        await _swipe(tester, -1);
        final data = semanticsNodes(tester)
            .singleWhere((d) => d.hasAction(SemanticsAction.scrollLeft));
        expect((data.scrollChildCount, data.scrollIndex), (5, 1));
      }
      handle.dispose();
    });

    testWidgets('FL-862: by default a slide is a stop that does nothing, and '
        'its ink well takes the taps meant for a button in it, and the drags '
        'meant for its scroll view', (tester) async {
      final handle = tester.ensureSemantics();
      final log = <String>[];
      await pump(tester, weighted(enableSplash: true, children: slides(log)));
      await tester.tapAt(tester.getCenter(find.text('S1')));
      await _settle(tester);
      expect(log, isEmpty);
      expect((await tabs(tester)).where((s) => s != 'After').length, 4);

      await pump(tester, weighted(children: slides(log)));
      await tester.tapAt(tester.getCenter(find.text('S1')));
      await _settle(tester);
      expect(log, ['1']);

      for (final (splash, moves) in [(true, false), (false, true)]) {
        final inner = ScrollController();
        addTearDown(inner.dispose);
        await pump(
          tester,
          weighted(
            enableSplash: splash,
            children: [
              SingleChildScrollView(
                controller: inner,
                child: const SizedBox(width: 90, height: 600),
              ),
              ...slides().skip(1),
            ],
          ),
        );
        await tester.timedDrag(
          find.byType(CarouselView),
          const Offset(0, -100),
          const Duration(milliseconds: 300),
        );
        await _settle(tester);
        expect(inner.offset, moves ? greaterThan(0) : 0, reason: '$splash');
      }
      handle.dispose();
    }, variant: _platforms);

    testWidgets('FL-863: TabPageSelector says "Tab 2 of 5", with no role, and '
        'its dot says nothing', (tester) async {
      final handle = tester.ensureSemantics();
      final tabs = TabController(length: 5, initialIndex: 1, vsync: tester);
      addTearDown(tabs.dispose);
      await tester.pumpWidget(
        MaterialApp(
          home: Material(
            child: Column(
              children: [
                TabPageSelector(controller: tabs),
                const TabPageSelectorIndicator(
                  backgroundColor: Colors.red,
                  borderColor: Colors.red,
                  size: 12,
                ),
              ],
            ),
          ),
        ),
      );
      final said = semanticsNodes(tester)
          .where((d) => d.label.isNotEmpty)
          .toList();
      expect(said.single.label, 'Tab 2 of 5');
      expect(said.single.role, SemanticsRole.none);
      handle.dispose();
    });

    testWidgets('FL-864: CarouselView.weighted(flexWeights: [1]) builds the '
        'next slide with no width: it has no node, but Tab stops on its '
        'button, and Enter presses it. PageView, itemExtent and ExcludeFocus '
        'do not', (tester) async {
      final handle = tester.ensureSemantics();
      final log = <String>[];
      await pump(tester, weighted(children: slides(log)));
      expect(inTree(), '1');
      expect(await tabs(tester), ['S1', 'S2', 'After']);
      await _tabTo(tester, 'S2');
      expect(
        tester
            .getSize(find.byType(TextButton, skipOffstage: false).at(1))
            .width,
        0,
      );
      expect(inTree(), '1');
      await _key(tester, LogicalKeyboardKey.enter);
      expect(log, ['2']);

      for (final view in [
        PageView(children: slides()),
        CarouselView(
          itemExtent: double.infinity,
          enableSplash: false,
          children: slides(),
        ),
        weighted(
          children: [
            for (final (i, s) in slides().indexed)
              ExcludeFocus(excluding: i != 0, child: s),
          ],
        ),
      ]) {
        await pump(tester, view);
        expect(inTree(), '1');
        expect(await tabs(tester), ['S1', 'After'], reason: '$view');
      }
      handle.dispose();
    });

    testWidgets(
      'FL-865: CarouselView.weighted(flexWeights: [1]) says it ends '
      'too early: animateToItem(4) reaches slide 5 with frames of 16 ms and '
      'stops short with frames of 50, but not on iOS and macOS, whose '
      'physics lets it past the end. jumpTo and a PageView get there with both',
      (tester) async {
        final handle = tester.ensureSemantics();
        ScrollPosition position() =>
            tester.state<ScrollableState>(find.byType(Scrollable)).position;
        final carousel = CarouselController();
        addTearDown(carousel.dispose);
        final pages = PageController();
        addTearDown(pages.dispose);
        final bounces = {
          TargetPlatform.iOS,
          TargetPlatform.macOS,
        }.contains(defaultTargetPlatform);
        for (final (ms, animated) in [(16, '5'), (50, bounces ? '5' : '4')]) {
          Future<void> settle() =>
              tester.pumpAndSettle(Duration(milliseconds: ms));
          await pump(tester, weighted(controller: carousel));
          // The last slide is four widths away; one slide and one with no
          // width are built, so their average is half a width.
          expect(position().maxScrollExtent, moreOrLessEquals(1.5 * 379.4));
          carousel.animateToItem(4);
          await settle();
          expect(inTree(), animated, reason: 'animateToItem, $ms ms');
          await pump(tester, const SizedBox());
          await pump(tester, weighted(controller: carousel));
          carousel.jumpTo(4 * 379.4);
          await settle();
          expect(inTree(), '5', reason: 'jumpTo, $ms ms');
          await pump(tester, PageView(controller: pages, children: slides()));
          expect(position().maxScrollExtent, moreOrLessEquals(4 * 379.4));
          pages.animateToPage(
            4,
            duration: const Duration(milliseconds: 300),
            curve: Curves.ease,
          );
          await settle();
          expect(inTree(), '5', reason: 'PageView, $ms ms');
        }
        handle.dispose();
      },
      variant: TargetPlatformVariant.all(),
    );
  });
}
