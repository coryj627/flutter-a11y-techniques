// PROBE, NOT FOR MERGE: keeps the iOS engine's list of semantics objects
// (accessibility_bridge.mm, UpdateSemantics) beside what the framework
// sends, and reports each child named that the engine would not have.
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/techniques/f15_combobox_autocomplete/f15_combobox_autocomplete.dart';
import 'package:flutter_test/flutter_test.dart';

import 'support/examples.dart';

class Bridge {
  final Map<int, List<int>> known = <int, List<int>>{};
  final Map<int, String> labels = <int, String>{};
  final List<String> missing = <String>[];
  int updates = 0;

  void apply(Map<int, Map<Symbol, dynamic>> nodes) {
    updates++;
    final Set<int> had = known.keys.toSet();
    nodes.forEach((int id, Map<Symbol, dynamic> n) {
      final List<int> t = (n[#childrenInTraversalOrder] as Int32List).toList();
      final List<int> h = (n[#childrenInHitTestOrder] as Int32List).toList();
      for (final int c in <int>{...t, ...h}) {
        if (c == 0) missing.add('update $updates: node $id names the ROOT as a child, traversal $t hit $h');
        if (!had.contains(c) && !nodes.containsKey(c)) {
          missing.add(
            'update $updates: node $id "${n[#identifier]}|${n[#label]}" names $c (was "${labels[c]}"); '
            'traversal $t hit $h; sent ${nodes.keys.toList()}',
          );
        }
      }
    });
    nodes.forEach((int id, Map<Symbol, dynamic> n) {
      known[id] = (n[#childrenInTraversalOrder] as Int32List).toList();
      labels[id] = '${n[#identifier]}|${n[#label]}';
    });
    final Set<int> reached = <int>{};
    void visit(int id) {
      if (!reached.add(id)) return;
      (known[id] ?? <int>[]).forEach(visit);
    }

    visit(0);
    known.removeWhere((int id, _) => !reached.contains(id));
  }
}

class Recorder implements ui.SemanticsUpdateBuilder {
  final Map<int, Map<Symbol, dynamic>> nodes = <int, Map<Symbol, dynamic>>{};
  @override
  dynamic noSuchMethod(Invocation i) {
    if (i.memberName == #updateNode) {
      nodes[i.namedArguments[#id] as int] = Map<Symbol, dynamic>.of(i.namedArguments);
    }
    return null;
  }

  @override
  ui.SemanticsUpdate build() {
    binding.bridge.apply(nodes);
    return ui.SemanticsUpdateBuilder().build();
  }
}

class ProbeBinding extends AutomatedTestWidgetsFlutterBinding {
  Bridge bridge = Bridge();
  @override
  ui.SemanticsUpdateBuilder createSemanticsUpdateBuilder() => Recorder();
}

final ProbeBinding binding = ProbeBinding();

void main() {
  binding;
  final opener = exampleOpener(f15ComboboxAutocomplete);
  for (final String slug in <String>['good-autocomplete', 'bad-no-label', 'good-dropdown-menu']) {
    testWidgets('fuzz $slug', (WidgetTester tester) async {
      int bad = 0, steps = 0, updates = 0, most = 0;
      for (int seed = 0; seed < 250; seed++) {
        final Random r = Random(seed);
        binding.bridge = Bridge();
        await tester.pumpWidget(const SizedBox());
        binding.bridge = Bridge();
        tester.view.devicePixelRatio = 3;
        tester.view.physicalSize = const Size(1206, 2622);
        tester.view.padding = const FakeViewPadding(top: 186, bottom: 102);
        tester.view.viewInsets = FakeViewPadding.zero;
        await opener(tester, slug);
        await tester.pumpAndSettle();
        final List<String> did = <String>[];
        await tester.showKeyboard(find.byType(EditableText));
        double inset = 0, target = 1005;
        String text = '';
        for (int step = 0; step < 60; step++) {
          steps++;
          switch (r.nextInt(18)) {
            case 4 || 5:
              final LogicalKeyboardKey k = <LogicalKeyboardKey>[
                LogicalKeyboardKey.keyO, LogicalKeyboardKey.arrowDown, LogicalKeyboardKey.arrowUp,
                LogicalKeyboardKey.escape, LogicalKeyboardKey.backspace, LogicalKeyboardKey.tab,
              ][r.nextInt(6)];
              if (r.nextBool()) {
                await tester.sendKeyEvent(k);
              } else {
                await tester.sendKeyDownEvent(k);
                await tester.pump(Duration(milliseconds: r.nextInt(30)));
                await tester.sendKeyUpEvent(k);
              }
              did.add('key ${k.keyLabel}');
            case 6:
              await tester.drag(find.byType(Scrollable).first, Offset(0, r.nextDouble() * 600 - 300), warnIfMissed: false);
              did.add('drag');
            case 7:
              final List<SemanticsNode> all = <SemanticsNode>[];
              void walk(SemanticsNode n) {
                all.add(n);
                n.visitChildren((SemanticsNode c) {
                  walk(c);
                  return true;
                });
              }
              walk(tester.binding.renderViews.first.owner!.semanticsOwner!.rootSemanticsNode!);
              final SemanticsNode n = all[r.nextInt(all.length)];
              final SemanticsAction a = <SemanticsAction>[
                SemanticsAction.showOnScreen, SemanticsAction.didGainAccessibilityFocus,
                SemanticsAction.didLoseAccessibilityFocus,
              ][r.nextInt(3)];
              if (n.getSemanticsData().hasAction(a) || a == SemanticsAction.showOnScreen) {
                tester.binding.renderViews.first.owner!.semanticsOwner!.performAction(n.id, a);
              }
              did.add('$a on ${n.id}');
            case 8:
              if (find.byType(EditableText).evaluate().isNotEmpty) {
                await tester.showKeyboard(find.byType(EditableText).first);
              }
              did.add('focus');
            case 2:
              final ScrollableState sc = tester.state<ScrollableState>(find.byType(Scrollable).first);
              final double to = r.nextDouble() * sc.position.maxScrollExtent;
              sc.position.jumpTo(to);
              did.add('scroll to $to');
            case 3:
              await tester.pumpAndSettle();
              did.add('settle');
            case 0:
              text = <String>['l', 'lo', 'lx', '', 'li'][r.nextInt(5)];
              tester.testTextInput.updateEditingValue(
                TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length)),
              );
              did.add('type "$text"');
            case 1:
              target = target == 0 ? 1005 : 0;
              did.add('keyboard to $target');
          }
          if (inset != target) {
            final double by = 1005 / (1 + r.nextInt(6));
            inset = target > inset ? min(target, inset + by) : max(target, inset - by);
            tester.view.viewInsets = FakeViewPadding(bottom: inset);
          }
          await tester.pump(Duration(milliseconds: <int>[0, 8, 16, 33, 100, 400][r.nextInt(6)]));
          most = max(most, binding.bridge.known.length);
          if (binding.bridge.missing.isNotEmpty) {
            bad++;
            if (bad <= 4) {
              debugPrint('MISSING $slug seed $seed step $step after ${did.skip(max(0, did.length - 5)).toList()} inset $inset');
              binding.bridge.missing.take(3).forEach((String m) => debugPrint('   $m'));
            }
            break;
          }
        }
        updates += binding.bridge.updates;
      }
      debugPrint('$slug: $bad of 250 seeds, $steps steps, $updates updates, at most $most nodes, root known ${binding.bridge.known.containsKey(0)}');
      debugDefaultTargetPlatformOverride = null;
      tester.view.reset();
    }, variant: TargetPlatformVariant.only(TargetPlatform.iOS));
  }
}
