import 'dart:async';
import 'dart:io';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/semantics.dart';

import 'app/app.dart';
import 'catalog/registry.dart';
import 'techniques/all_techniques.dart';

void main() {
  ProbeBinding();
  runApp(
    A11yTechniquesApp(
      registry: TechniqueRegistry(allTechniques),
      platform: currentAppPlatform(),
    ),
  );
  // Flutter web builds its accessibility tree only on request. Enable it at
  // startup so assistive technology always has it.
  // https://docs.flutter.dev/ui/accessibility/web-accessibility
  if (kIsWeb) {
    SemanticsBinding.instance.ensureSemantics();
  }
  _probe();
}

/// PROBE, NOT FOR MERGE: keeps the iOS engine's list of semantics objects
/// beside every update the framework sends, and logs, to
/// tmp/axprobe-dart.log, each child named that the engine would not have.
class ProbeBinding extends WidgetsFlutterBinding {
  static final Map<int, Map<Symbol, dynamic>> sent =
      <int, Map<Symbol, dynamic>>{};
  static final Set<int> known = <int>{};
  static final List<String> trace = <String>[];
  static int updates = 0;

  @override
  ui.SemanticsUpdateBuilder createSemanticsUpdateBuilder() => _Tee();

  static void apply(Map<int, Map<Symbol, dynamic>> nodes) {
    updates++;
    final List<String> missing = <String>[];
    final StringBuffer line = StringBuffer('U$updates ');
    nodes.forEach((int id, Map<Symbol, dynamic> n) {
      final Int32List t = n[#childrenInTraversalOrder] as Int32List;
      final Int32List h = n[#childrenInHitTestOrder] as Int32List;
      final String name = '${n[#identifier]}|${n[#label]}';
      line.write(
        '$id"${name.substring(0, name.length.clamp(0, 30))}"${n[#rect]}t$t'
        '${t.length == h.length ? '' : 'h$h'} ',
      );
      for (final int c in <int>{...t, ...h}) {
        if (c == 0 || (!known.contains(c) && !nodes.containsKey(c))) {
          missing.add('MISSING U$updates node $id "$name" names $c, last "${sent[c]?[#label]}" t$t h$h');
        }
      }
    });
    trace.add(line.toString());
    if (trace.length > 80) trace.removeAt(0);
    sent.addAll(nodes);
    known.addAll(nodes.keys);
    final Set<int> reached = <int>{};
    void visit(int id) {
      if (!reached.add(id)) return;
      (sent[id]?[#childrenInTraversalOrder] as Int32List?)?.forEach(visit);
    }

    visit(0);
    known.retainAll(reached);
    if (missing.isNotEmpty) {
      missing.forEach(probeWrite);
      trace.skip(trace.length > 6 ? trace.length - 6 : 0).forEach(probeWrite);
    }
  }
}

class _Tee implements ui.SemanticsUpdateBuilder {
  final ui.SemanticsUpdateBuilder real = ui.SemanticsUpdateBuilder();
  final Map<int, Map<Symbol, dynamic>> nodes = <int, Map<Symbol, dynamic>>{};

  @override
  dynamic noSuchMethod(Invocation i) {
    if (i.memberName == #updateNode) {
      nodes[i.namedArguments[#id] as int] = Map<Symbol, dynamic>.of(
        i.namedArguments,
      );
      return Function.apply(real.updateNode, <Object?>[], i.namedArguments);
    }
    return Function.apply(real.updateCustomAction, <Object?>[], i.namedArguments);
  }

  @override
  ui.SemanticsUpdate build() {
    ProbeBinding.apply(nodes);
    return real.build();
  }
}

final File _log = File('${Directory.systemTemp.path}/axprobe-dart.log');
void probeWrite(String s) => _log.writeAsStringSync(
  '${(DateTime.now().millisecondsSinceEpoch / 1000).toStringAsFixed(3)} dart $s\n',
  mode: FileMode.append,
);

void _probe() {
  probeWrite('LAUNCH');
  final File ask = File('${Directory.systemTemp.path}/axprobe-ask');
  final File poison = File('${Directory.systemTemp.path}/axprobe-poison');
  int poisoned = 0;
  Timer.periodic(const Duration(milliseconds: 500), (_) {
    if (ask.existsSync()) {
      ask.deleteSync();
      int n = 0;
      void visit(SemanticsNode node) {
        n++;
        node.visitChildren((SemanticsNode c) {
          visit(c);
          return true;
        });
      }

      final SemanticsNode? root = RendererBinding
          .instance.renderViews.first.owner?.semanticsOwner?.rootSemanticsNode;
      if (root != null) visit(root);
      probeWrite('ASKED root ${root?.rect} nodes $n, updates ${ProbeBinding.updates}');
      ProbeBinding.trace.forEach(probeWrite);
    }
    if (poison.existsSync()) {
      // Sends again, unchanged, what was last sent for every node but the
      // root, except that one node names a child the engine does not have.
      poison.deleteSync();
      final List<int> ids =
          ProbeBinding.known.where((int id) => id != 0).toList();
      final int at = ids[poisoned % ids.length];
      final int stranger = 100000 + poisoned++;
      final ui.SemanticsUpdateBuilder b = ui.SemanticsUpdateBuilder();
      for (final int id in ids) {
        final Map<Symbol, dynamic> n = Map<Symbol, dynamic>.of(
          ProbeBinding.sent[id]!,
        );
        if (id == at) {
          for (final Symbol k in <Symbol>[
            #childrenInTraversalOrder,
            #childrenInHitTestOrder,
          ]) {
            n[k] = Int32List.fromList(<int>[...n[k] as Int32List, stranger]);
          }
        }
        Function.apply(b.updateNode, <Object?>[], n);
      }
      PlatformDispatcher.instance.implicitView!.updateSemantics(b.build());
      probeWrite('POISON $poisoned: node $at of ${ids.length} names $stranger');
    }
  });
}
