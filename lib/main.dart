import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/semantics.dart';

import 'app/app.dart';
import 'catalog/registry.dart';
import 'techniques/all_techniques.dart';

void main() {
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

/// PROBE, NOT FOR MERGE: logs Flutter's own semantics tree beside the
/// native log in tmp/axprobe.log.
void _probe() {
  final File log = File('${Directory.systemTemp.path}/axprobe-dart.log');
  void write(String s) => log.writeAsStringSync(
    '${(DateTime.now().millisecondsSinceEpoch / 1000).toStringAsFixed(3)} dart $s\n',
    mode: FileMode.append,
  );
  write('LAUNCH');
  final SemanticsBinding binding = SemanticsBinding.instance;
  binding.addSemanticsEnabledListener(
    () => write('ENABLED ${binding.semanticsEnabled}'),
  );
  final File ask = File('${Directory.systemTemp.path}/axprobe-ask');
  Timer.periodic(const Duration(seconds: 1), (_) {
    if (!ask.existsSync()) return;
    final List<String> views = <String>[];
    for (final RenderView view in RendererBinding.instance.renderViews) {
      final SemanticsNode? root = view.owner?.semanticsOwner?.rootSemanticsNode;
      int n = 0, labels = 0;
      bool visit(SemanticsNode node) {
        n++;
        if (node.label.isNotEmpty) labels++;
        node.visitChildren(visit);
        return true;
      }

      if (root != null) visit(root);
      views.add(
        'view ${view.flutterView.viewId} root=${root?.id} '
        '${root?.rect.width}x${root?.rect.height} nodes=$n labels=$labels',
      );
    }
    final String now =
        'enabled=${binding.semanticsEnabled} '
        'platform=${binding.platformDispatcher.semanticsEnabled} '
        'handles=${binding.debugOutstandingSemanticsHandles} '
        'life=${binding is WidgetsBinding ? (binding as WidgetsBinding).lifecycleState : '-'} '
        '${views.join(', ')}';
    write('STATE $now');
    ask.deleteSync();
  });
}
