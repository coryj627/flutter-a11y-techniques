import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/app/app.dart';
import 'package:flutter_a11y_techniques/app/screens.dart';
import 'package:flutter_a11y_techniques/app/widgets.dart';
import 'package:flutter_a11y_techniques/catalog/registry.dart';
import 'package:flutter_a11y_techniques/techniques/all_techniques.dart';
import 'package:flutter_test/flutter_test.dart';

/// Tab and Shift+Tab on a [PageScaffold] that was scrolled away from focus:
/// the control that gets focus must be in view. Flutter's default scrolls
/// only towards the end for Tab and only towards the start for Shift+Tab, so
/// it leaves a control on the other side where it is, out of sight.
///
/// The page under test is 400 by 600, and its view starts under the app bar,
/// at 56. [focusInView] is on the group round the Navigator, as in the app,
/// and in the page's body. The tests of the app's own screens at the end hold
/// the app to that.
void main() {
  const platforms = TargetPlatformVariant({
    TargetPlatform.linux,
    TargetPlatform.macOS,
    TargetPlatform.windows,
    TargetPlatform.android,
    TargetPlatform.iOS,
  });
  const pageView = Rect.fromLTRB(0, 56, 400, 600);

  Widget control(String label, {double height = 80, VoidCallback? onPressed}) =>
      SizedBox(
        height: height,
        child: TextButton(onPressed: onPressed ?? () {}, child: Text(label)),
      );

  /// Opens a page of [children] over another, so that it has Back.
  Future<void> pump(WidgetTester tester, List<Widget> children) async {
    tester.view.physicalSize = const Size(400, 600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        builder: (_, child) => FocusTraversalGroup(
          policy: ReadingOrderTraversalPolicy(
            requestFocusCallback: focusInView,
          ),
          child: child!,
        ),
        initialRoute: '/page',
        routes: {
          '/': (_) => const SizedBox(),
          '/page': (_) => PageScaffold(title: 'Page', children: children),
        },
      ),
    );
    await tester.pumpAndSettle();
  }

  /// B1 to B20, each 80 high: 1632 with the page's padding, in a view of 544.
  Future<void> pumpList(WidgetTester tester) =>
      pump(tester, [for (var i = 1; i <= 20; i++) control('B$i')]);

  Future<void> press(
    WidgetTester tester,
    LogicalKeyboardKey key, {
    bool shift = false,
  }) async {
    if (shift) await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
    await tester.sendKeyEvent(key);
    if (shift) await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
    await tester.pumpAndSettle();
  }

  Future<void> tab(WidgetTester tester) =>
      press(tester, LogicalKeyboardKey.tab);
  Future<void> shiftTab(WidgetTester tester) =>
      press(tester, LogicalKeyboardKey.tab, shift: true);

  /// The scroll view round the control [label].
  ScrollPosition viewOf(WidgetTester tester, String label) =>
      Scrollable.of(tester.element(find.text(label))).position;

  /// Turns the mouse's wheel over [at] until [view] is at its end or start.
  Future<void> wheel(
    WidgetTester tester,
    ScrollPosition view, {
    required bool toEnd,
    Offset at = const Offset(200, 580),
  }) async {
    await tester.sendEventToBinding(
      PointerScrollEvent(
        position: at,
        scrollDelta: Offset(0, toEnd ? 4000 : -4000),
      ),
    );
    await tester.pumpAndSettle();
    expect(view.pixels, toEnd ? view.maxScrollExtent : 0);
  }

  /// Presses Page Down or Page Up until [view] is at its end or start.
  Future<void> pageKeys(
    WidgetTester tester,
    ScrollPosition view, {
    required bool toEnd,
  }) async {
    for (var i = 0; i < 5; i++) {
      await press(
        tester,
        toEnd ? LogicalKeyboardKey.pageDown : LogicalKeyboardKey.pageUp,
      );
    }
    expect(view.pixels, toEnd ? view.maxScrollExtent : 0);
  }

  Rect focusRect(WidgetTester tester) =>
      tester.binding.focusManager.primaryFocus!.rect;

  /// What has focus: Back, or the text of a [control].
  String focused(WidgetTester tester) {
    final node = tester.binding.focusManager.primaryFocus!.context!;
    if (node.findAncestorWidgetOfExactType<BackButton>() != null) return 'Back';
    final label = find.descendant(
      of: find.byWidget(node.widget),
      matching: find.byType(Text),
    );
    return tester.widget<Text>(label).data!;
  }

  /// Expects [label] to have focus and all of it to be inside [views].
  void expectInView(
    WidgetTester tester,
    String label, {
    List<Rect> views = const [pageView],
  }) {
    expect(focused(tester), label);
    final rect = focusRect(tester);
    for (final view in views) {
      expect(
        rect.top >= view.top && rect.bottom <= view.bottom,
        isTrue,
        reason: '$label has focus at $rect, and the view is $view',
      );
    }
  }

  final ways = {'the wheel': wheel, 'the scroll keys': pageKeys};
  for (final MapEntry(key: way, value: scroll) in ways.entries) {
    testWidgets('scrolled with $way, Tab from Back brings the first control '
        'into view', (tester) async {
      await pumpList(tester);
      await tab(tester);
      expect(focused(tester), 'Back');
      await scroll(tester, viewOf(tester, 'B1'), toEnd: true);
      await tab(tester);
      expectInView(tester, 'B1');
    }, variant: platforms);

    testWidgets('scrolled with $way, Tab from a control brings the next one '
        'into view, and the one after it', (tester) async {
      await pumpList(tester);
      await tab(tester);
      await tab(tester);
      expect(focused(tester), 'B1');
      await scroll(tester, viewOf(tester, 'B1'), toEnd: true);
      await tab(tester);
      expectInView(tester, 'B2');
      await tab(tester);
      expectInView(tester, 'B3');
    }, variant: platforms);

    testWidgets('scrolled with $way, Shift+Tab from a control brings the one '
        'before it into view', (tester) async {
      await pumpList(tester);
      for (var i = 0; i <= 20; i++) {
        await tab(tester);
      }
      expect(focused(tester), 'B20');
      await scroll(tester, viewOf(tester, 'B1'), toEnd: false);
      await shiftTab(tester);
      expectInView(tester, 'B19');
      await shiftTab(tester);
      expectInView(tester, 'B18');
    }, variant: platforms);
  }

  testWidgets('Shift+Tab on a page that has just opened brings the last '
      'control into view', (tester) async {
    await pumpList(tester);
    expect(tester.binding.focusManager.primaryFocus, isA<FocusScopeNode>());
    await shiftTab(tester);
    expectInView(tester, 'B20');
  }, variant: platforms);

  testWidgets('going round, Tab brings the first control into view and '
      'Shift+Tab the last', (tester) async {
    await pumpList(tester);
    for (var i = 0; i <= 20; i++) {
      await tab(tester);
    }
    expect(focused(tester), 'B20');
    await tab(tester);
    expect(focused(tester), 'Back');
    await tab(tester);
    expectInView(tester, 'B1');
    await shiftTab(tester);
    expect(focused(tester), 'Back');
    await shiftTab(tester);
    expectInView(tester, 'B20');
  }, variant: platforms);

  testWidgets('a control taller than the view shows its start, by Tab and by '
      'Shift+Tab', (tester) async {
    await pump(tester, [
      control('Before'),
      control('Tall', height: 900),
      control('After'),
      const SizedBox(height: 600),
    ]);
    final view = viewOf(tester, 'Before');
    await tab(tester);
    await tab(tester);
    expect(focused(tester), 'Before');
    await tab(tester);
    expect(focused(tester), 'Tall');
    expect(focusRect(tester).top, pageView.top, reason: 'Tab');

    await wheel(tester, view, toEnd: true);
    await shiftTab(tester);
    expectInView(tester, 'Before');
    await wheel(tester, view, toEnd: true);
    await tab(tester);
    expect(focused(tester), 'Tall');
    expect(focusRect(tester).top, pageView.top, reason: 'Tab, from below it');

    await tab(tester);
    expectInView(tester, 'After');
    await wheel(tester, view, toEnd: false);
    await shiftTab(tester);
    expect(focused(tester), 'Tall');
    expect(focusRect(tester).top, pageView.top, reason: 'Shift+Tab');
  }, variant: platforms);

  group('a scroll view on the page', () {
    const box = ValueKey('box');

    /// Room, Before, a box 160 high that scrolls In1 to In4, After, and room.
    /// There is so much room that each of them can be scrolled out of the
    /// page's view at either edge, and that the box, however it has scrolled,
    /// has its controls below Before and above After: the box has no
    /// traversal group, so the order goes by position.
    Future<(ScrollPosition page, ScrollPosition box)> pumpBox(
      WidgetTester tester,
    ) async {
      await pump(tester, [
        const SizedBox(height: 600),
        control('Before'),
        const SizedBox(height: 400),
        SizedBox(
          key: box,
          height: 160,
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [for (var i = 1; i <= 4; i++) control('In$i')],
            ),
          ),
        ),
        const SizedBox(height: 600),
        control('After'),
        const SizedBox(height: 600),
      ]);
      return (viewOf(tester, 'Before'), viewOf(tester, 'In1'));
    }

    Future<void> tabTo(WidgetTester tester, String label) async {
      for (var i = 0; i < 7; i++) {
        await tab(tester);
        if (focused(tester) == label) return;
      }
      fail('Tab did not reach $label');
    }

    /// Scrolls [view] to its end or its start, as someone would by any means.
    Future<void> scroll(
      WidgetTester tester,
      ScrollPosition view, {
      required bool toEnd,
    }) async {
      view.jumpTo(toEnd ? view.maxScrollExtent : 0);
      await tester.pumpAndSettle();
    }

    void expectInBoth(WidgetTester tester, String label) => expectInView(
      tester,
      label,
      views: [tester.getRect(find.byKey(box)), pageView],
    );

    testWidgets('Tab into it, in it, and out of it', (tester) async {
      final (page, box) = await pumpBox(tester);
      await tabTo(tester, 'Before');
      await scroll(tester, page, toEnd: true);
      await scroll(tester, box, toEnd: true);
      await tab(tester);
      expectInBoth(tester, 'In1');
      await scroll(tester, page, toEnd: true);
      await scroll(tester, box, toEnd: true);
      await tab(tester);
      expectInBoth(tester, 'In2');
      await tabTo(tester, 'In4');
      await scroll(tester, page, toEnd: true);
      await tab(tester);
      expectInView(tester, 'After');
    }, variant: platforms);

    testWidgets('Shift+Tab into it, in it, and out of it', (tester) async {
      final (page, box) = await pumpBox(tester);
      await tabTo(tester, 'After');
      await scroll(tester, page, toEnd: false);
      await scroll(tester, box, toEnd: false);
      await shiftTab(tester);
      expectInBoth(tester, 'In4');
      await scroll(tester, page, toEnd: false);
      await scroll(tester, box, toEnd: false);
      await shiftTab(tester);
      expectInBoth(tester, 'In3');
      await shiftTab(tester);
      await shiftTab(tester);
      expect(focused(tester), 'In1');
      await scroll(tester, page, toEnd: false);
      await shiftTab(tester);
      expectInView(tester, 'Before');
    }, variant: platforms);

    // Scrolling the box back to In1 moves In1 down the page, here past the
    // end of the page's view, where only a second look finds it.
    testWidgets('Tab into it where its start is at the edge of the page\'s '
        'view', (tester) async {
      final (page, box) = await pumpBox(tester);
      await tabTo(tester, 'Before');
      await scroll(tester, box, toEnd: true);
      page.jumpTo(600);
      await tester.pumpAndSettle();
      expect(
        tester.getTopLeft(find.byKey(const ValueKey('box'))).dy,
        inExclusiveRange(pageView.bottom - 80, pageView.bottom),
      );
      await tab(tester);
      expectInBoth(tester, 'In1');
    }, variant: platforms);
  });

  // An example shows what Flutter does with a group of its own, so a press
  // that starts in one leaves the next control where Flutter does. A press
  // that starts outside it brings the control into view.
  testWidgets('in a group of the example\'s own, Tab and Shift+Tab leave the '
      'next control where Flutter does, out of view', (tester) async {
    await pump(tester, [
      control('Before'),
      FocusTraversalGroup(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [for (var i = 1; i <= 20; i++) control('Own$i')],
        ),
      ),
      control('After'),
    ]);
    final view = viewOf(tester, 'Before');
    for (var i = 0; i < 3; i++) {
      await tab(tester);
    }
    expect(focused(tester), 'Own1');
    await wheel(tester, view, toEnd: true);
    await tab(tester);
    expect(focused(tester), 'Own2');
    expect(view.pixels, view.maxScrollExtent, reason: 'Tab');
    expect(focusRect(tester).bottom, lessThan(pageView.top));

    await shiftTab(tester);
    await shiftTab(tester);
    expect(focused(tester), 'Before');
    await wheel(tester, view, toEnd: true);
    await tab(tester);
    expectInView(tester, 'Own1');

    for (var i = 2; i <= 20; i++) {
      await tab(tester);
    }
    expect(focused(tester), 'Own20');
    await wheel(tester, view, toEnd: false);
    await shiftTab(tester);
    expect(focused(tester), 'Own19');
    expect(view.pixels, 0, reason: 'Shift+Tab');
    expect(focusRect(tester).top, greaterThan(pageView.bottom));
  }, variant: platforms);

  // What an example opens itself is on no PageScaffold and keeps Flutter's
  // default, though the group round the Navigator holds it too.
  group(
    'Tab leaves the next control where Flutter does, above the view, in',
    () {
      Widget list() => SizedBox(
        height: 240,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [for (var i = 1; i <= 8; i++) control('Own$i')],
          ),
        ),
      );
      final opened = <String, void Function(BuildContext context)>{
        'a sheet': (context) => showModalBottomSheet<void>(
          context: context,
          builder: (_) => list(),
        ),
        'a dialog': (context) => showDialog<void>(
          context: context,
          builder: (_) => Dialog(child: list()),
        ),
        'a page of its own': (context) => Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => Scaffold(body: Center(child: list())),
          ),
        ),
      };
      for (final MapEntry(key: what, value: open) in opened.entries) {
        testWidgets(what, (tester) async {
          await pump(tester, [
            Builder(
              builder: (context) => TextButton(
                onPressed: () => open(context),
                child: const Text('Open'),
              ),
            ),
          ]);
          await tester.tap(find.text('Open'));
          await tester.pumpAndSettle();
          await tab(tester);
          expect(focused(tester), 'Own1');
          final view = viewOf(tester, 'Own1');
          await wheel(
            tester,
            view,
            toEnd: true,
            at: tester.getCenter(find.text('Own2')),
          );
          await tab(tester);
          expect(focused(tester), 'Own2');
          expect(view.pixels, view.maxScrollExtent);
        }, variant: platforms);
      }
    },
  );

  // The app's own screens and an example's, in a view low enough for each to
  // scroll.
  const screens = {
    CatalogScreen: '/',
    TechniqueScreen: '/t/C01',
    ExampleScreen: '/t/C01/good-text',
    AboutScreen: '/about',
  };
  for (final MapEntry(key: screen, value: route) in screens.entries) {
    testWidgets('$screen: Tab from the app bar brings the first control into '
        'view, and Shift+Tab, going round, the last', (tester) async {
      tester.view.physicalSize = const Size(400, 180);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        A11yTechniquesApp(
          registry: TechniqueRegistry(allTechniques),
          initialRoute: route,
        ),
      );
      await tester.pumpAndSettle();
      final body = find.descendant(
        of: find.byType(screen),
        matching: find.byType(SingleChildScrollView),
      );
      final controls = find.descendant(
        of: body,
        matching: find.byType(InkWell),
      );
      void expectWholeInView(Finder control) {
        final rect = focusRect(tester);
        expect(rect, tester.getRect(control));
        expect(rect.top, greaterThanOrEqualTo(56));
        expect(rect.bottom, lessThanOrEqualTo(180));
      }

      await tab(tester);
      expect(
        tester.binding.focusManager.primaryFocus!.context!
            .findAncestorWidgetOfExactType<AppBar>(),
        isNotNull,
      );
      await tester.sendEventToBinding(
        const PointerScrollEvent(
          position: Offset(200, 100),
          scrollDelta: Offset(0, 100000),
        ),
      );
      await tester.pumpAndSettle();
      expect(tester.getRect(controls.first).bottom, lessThan(56));
      await tab(tester);
      expectWholeInView(controls.first);

      await shiftTab(tester);
      expect(tester.getRect(controls.last).bottom, greaterThan(180));
      await shiftTab(tester);
      expectWholeInView(controls.last);
    }, variant: platforms);
  }

  // Two techniques found the fault on the page round their examples: I14 with
  // a box that scrolls, and C17 with large text.
  group('in an example, on a screen of 320 by 640,', () {
    Future<void> open(
      WidgetTester tester,
      String route, {
      double textScale = 1,
    }) async {
      tester.view.physicalSize = const Size(320, 640);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = textScale;
      addTearDown(tester.view.reset);
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      await tester.pumpWidget(
        A11yTechniquesApp(
          registry: TechniqueRegistry(allTechniques),
          initialRoute: route,
        ),
      );
      await tester.pumpAndSettle();
    }

    /// Expects all of what has focus, which must be [control] or in it, to be
    /// inside every scroll view round it.
    void expectSeen(WidgetTester tester, Finder control, String reason) {
      final node = tester.binding.focusManager.primaryFocus!;
      expect(
        tester.getRect(control).inflate(1).contains(node.rect.center),
        isTrue,
        reason: '$reason: $control has focus',
      );
      var view = Scrollable.maybeOf(node.context!);
      expect(view, isNotNull, reason: reason);
      while (view != null) {
        final box = view.context.findRenderObject()! as RenderBox;
        final rect = box.localToGlobal(Offset.zero) & box.size;
        expect(
          node.rect.top >= rect.top - 0.01 &&
              node.rect.bottom <= rect.bottom + 0.01,
          isTrue,
          reason: '$reason: focus at ${node.rect}, the view is $rect',
        );
        view = Scrollable.maybeOf(view.context);
      }
    }

    Finder byId(String id) => find.byKey(ValueKey<String>(id));

    testWidgets('I14 good-controls-inside: Tab and Shift+Tab into the '
        'scrolled box bring its button into view', (tester) async {
      const id = 'i14-good-controls-inside';
      await open(tester, '/t/I14/good-controls-inside');
      final first = byId('$id-save-booking');
      final last = byId('$id-save-refunds');
      final box = Scrollable.of(tester.element(first));
      Offset inBox() => tester.getCenter(find.byWidget(box.widget));

      await tab(tester);
      expect(focused(tester), 'Back');
      await wheel(tester, box.position, toEnd: true, at: inBox());
      await tab(tester);
      expectSeen(tester, first, 'Tab from Back');

      for (var i = 0; i < 6; i++) {
        await tab(tester);
      }
      expectSeen(tester, byId('$id-continue'), 'Tab out of the box');
      await wheel(tester, box.position, toEnd: false, at: inBox());
      await shiftTab(tester);
      expectSeen(tester, last, 'Shift+Tab from Continue');
    }, variant: platforms);

    for (final slug in ['good-widgets', 'good-material']) {
      testWidgets('C17 $slug at 200% text: Shift+Tab from Back brings Save '
          'into view, and Tab after scrolling the next control', (
        tester,
      ) async {
        await open(tester, '/t/C17/$slug', textScale: 2);
        final save = find.text('Save').hitTestable();
        final previous = find.text('Previous slide');
        final page = Scrollable.of(tester.element(previous)).position;
        await tab(tester);
        expect(focused(tester), 'Back');
        expect(save, findsNothing, reason: 'Save is below the view');
        await shiftTab(tester);
        expectSeen(tester, save, 'Shift+Tab from Back');

        page.jumpTo(page.maxScrollExtent);
        await tester.pumpAndSettle();
        await tab(tester);
        await tab(tester);
        expectSeen(tester, previous, 'Tab, with the page at its end');
      }, variant: platforms);
    }
  });

  // Two bad examples look different from what Flutter's default gives, and the
  // owner has accepted both (2026-12-25). Neither one's defect changes. Each
  // on a screen so small that it scrolls.
  group('accepted on a bad example', () {
    Future<void> open(
      WidgetTester tester,
      String route, {
      required double height,
      required double textScale,
    }) async {
      tester.view.physicalSize = Size(320, height);
      tester.view.devicePixelRatio = 1;
      tester.platformDispatcher.textScaleFactorTestValue = textScale;
      addTearDown(tester.view.reset);
      addTearDown(tester.platformDispatcher.clearAllTestValues);
      await tester.pumpWidget(
        A11yTechniquesApp(
          registry: TechniqueRegistry(allTechniques),
          initialRoute: route,
        ),
      );
      await tester.pumpAndSettle();
    }

    /// The rectangle of the control with focus, which must be [id]'s.
    Rect rectOf(WidgetTester tester, String id) {
      final node = tester.binding.focusManager.primaryFocus!;
      expect(
        find.ancestor(
          of: find.byWidget(node.context!.widget),
          matching: find.byKey(ValueKey<String>(id)),
        ),
        findsOneWidget,
        reason: '$id has focus',
      );
      return node.rect;
    }

    // The numbered order is a group of the example's own, so in it Flutter's
    // default holds. Going round now shows Map, so the page is not at its end
    // any more, and the last press leaves Save plan below the view.
    testWidgets('I02 bad-order-missing: after a round, Shift+Tab from First '
        'aid leaves Save plan below the view', (tester) async {
      const id = 'i02-bad-order-missing';
      await open(tester, '/t/I02/bad-order-missing', height: 480, textScale: 2);
      for (var i = 0; i < 9; i++) {
        await tab(tester);
      }
      final map = rectOf(tester, '$id-map');
      expect(map.top, greaterThanOrEqualTo(56));
      expect(map.bottom, lessThanOrEqualTo(480));
      await shiftTab(tester);
      await shiftTab(tester);
      final aid = rectOf(tester, '$id-aid');
      expect(aid.top, greaterThanOrEqualTo(56));
      expect(aid.bottom, lessThanOrEqualTo(480));
      await shiftTab(tester);
      expect(rectOf(tester, '$id-save').top, greaterThanOrEqualTo(480));
    }, variant: platforms);

    // The button that Shift+Tab reaches first is the last one, below the
    // view. The page now shows it, behind the question that its focus opens.
    testWidgets('I03 bad-opens-on-focus: Shift+Tab on the page just opened '
        'shows the button behind the question', (tester) async {
      await open(
        tester,
        '/t/I03/bad-opens-on-focus',
        height: 380,
        textScale: 1,
      );
      final button = find.text('Remove Summit path');
      expect(tester.getRect(button).top, greaterThanOrEqualTo(380));
      await shiftTab(tester);
      expect(find.text('Remove Summit path?'), findsOneWidget);
      expect(tester.getRect(button).top, greaterThanOrEqualTo(56));
      expect(tester.getRect(button).bottom, lessThanOrEqualTo(380));
    }, variant: platforms);
  });

  group('while a view scrolls by itself,', () {
    /// Presses [key], and lets [ms] of what it starts go by.
    Future<void> pressAndWait(
      WidgetTester tester,
      LogicalKeyboardKey key,
      int ms,
    ) async {
      await tester.sendKeyEvent(key);
      await tester.pump();
      await tester.pump(Duration(milliseconds: ms));
    }

    /// Three panels, each a view that scrolls its own control, in a view
    /// that [go] takes to another panel in 300 ms.
    final views = {
      'TabBarView': (WidgetTester tester, List<Widget> panels) {
        final tabs = TabController(length: 3, vsync: tester);
        addTearDown(tabs.dispose);
        return (TabBarView(controller: tabs, children: panels), tabs.animateTo);
      },
      'PageView': (WidgetTester tester, List<Widget> panels) {
        final pages = PageController();
        addTearDown(pages.dispose);
        return (
          PageView(controller: pages, children: panels),
          (int panel) => pages.animateToPage(
            panel,
            duration: kTabScrollDuration,
            curve: Curves.ease,
          ),
        );
      },
    };
    for (final MapEntry(key: name, value: build) in views.entries) {
      /// Next, the panels, and Previous, with so much room round them that
      /// they can be scrolled out of the page's view at either edge.
      Future<(ScrollPosition page, ScrollPosition panels)> pumpPanels(
        WidgetTester tester,
      ) async {
        final (view, go) = build(tester, [
          for (var i = 1; i <= 3; i++)
            SingleChildScrollView(child: control('Panel $i')),
        ]);
        await pump(tester, [
          const SizedBox(height: 600),
          control('Next', onPressed: () => go(1)),
          SizedBox(height: 160, child: view),
          control('Previous', onPressed: () => go(0)),
          const SizedBox(height: 600),
        ]);
        await tab(tester);
        await tab(tester);
        expect(focused(tester), 'Next');
        final panels = find.descendant(
          of: find.byWidget(view),
          matching: find.byType(Scrollable),
        );
        return (
          viewOf(tester, 'Next'),
          tester.state<ScrollableState>(panels.first).position,
        );
      }

      testWidgets('$name: Tab after Next lets it end where it goes', (
        tester,
      ) async {
        final (_, panels) = await pumpPanels(tester);
        await pressAndWait(tester, LogicalKeyboardKey.enter, 100);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.pump();
        expect(focused(tester), 'Panel 1', reason: 'on its way out');
        await tester.pumpAndSettle();
        expect(panels.pixels, panels.viewportDimension);
      }, variant: platforms);

      testWidgets('$name: Shift+Tab after Previous lets it end where it '
          'goes', (tester) async {
        final (_, panels) = await pumpPanels(tester);
        await press(tester, LogicalKeyboardKey.enter);
        await tab(tester);
        await tab(tester);
        expect(focused(tester), 'Previous');
        await pressAndWait(tester, LogicalKeyboardKey.enter, 100);
        await tester.sendKeyDownEvent(LogicalKeyboardKey.shiftLeft);
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        await tester.sendKeyUpEvent(LogicalKeyboardKey.shiftLeft);
        await tester.pump();
        expect(focused(tester), 'Panel 2', reason: 'on its way out');
        await tester.pumpAndSettle();
        expect(panels.pixels, 0);
      }, variant: platforms);

      testWidgets('$name: once it has ended, Tab and Shift+Tab bring the '
          'control on the new panel into view', (tester) async {
        final (page, panels) = await pumpPanels(tester);
        await press(tester, LogicalKeyboardKey.enter);
        expect(panels.pixels, panels.viewportDimension);
        await wheel(tester, page, toEnd: true);
        await tab(tester);
        expectInView(tester, 'Panel 2');
        expect(panels.pixels, panels.viewportDimension);

        await tab(tester);
        expect(focused(tester), 'Previous');
        await press(tester, LogicalKeyboardKey.enter);
        expect(panels.pixels, 0);
        await wheel(tester, page, toEnd: false);
        await shiftTab(tester);
        expectInView(tester, 'Panel 1');
        expect(panels.pixels, 0);
      }, variant: platforms);
    }

    testWidgets('the page, by Page Down: Tab brings the next control into '
        'view', (tester) async {
      await pumpList(tester);
      await tab(tester);
      await tab(tester);
      expect(focused(tester), 'B1');
      await press(tester, LogicalKeyboardKey.pageDown);
      await pressAndWait(tester, LogicalKeyboardKey.pageDown, 50);
      expect(viewOf(tester, 'B1').isScrollingNotifier.value, isTrue);
      await tab(tester);
      expectInView(tester, 'B2');
    }, variant: platforms);
  });

  // As before: a control that is in view does not move, and one that is not
  // comes just inside the edge that it is past.
  testWidgets('on a page not scrolled away from focus, Tab and Shift+Tab '
      'scroll as Flutter does by default', (tester) async {
    await pumpList(tester);
    final view = viewOf(tester, 'B1');
    await tab(tester);
    expect((focused(tester), view.pixels), ('Back', 0));
    // Bn ends at 16 + 80n, in a view of 544: B6 is the last wholly in it.
    for (var i = 1; i <= 20; i++) {
      await tab(tester);
      final end = 16.0 + 80 * i;
      expect(focused(tester), 'B$i');
      expect(view.pixels, end > 544 ? end - 544 : 0, reason: 'Tab to B$i');
    }
    for (var i = 19; i >= 1; i--) {
      final before = view.pixels;
      await shiftTab(tester);
      final start = 16.0 + 80 * (i - 1);
      expect(focused(tester), 'B$i');
      expect(
        view.pixels,
        start < before ? start : before,
        reason: 'Shift+Tab to B$i',
      );
    }
    await shiftTab(tester);
    expect(focused(tester), 'Back');
  }, variant: platforms);
}
