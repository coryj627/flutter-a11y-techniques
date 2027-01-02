import 'package:flutter_a11y_techniques/catalog/technique.dart';

/// What is wrong with the workarounds of [technique] (D32), given the part
/// of its doc that a person wrote; empty when nothing is. Every technique's
/// slugs are checked too, because the slug is how `tool/doc_code.dart` and
/// the docs tell the three kinds apart.
List<String> workaroundProblems(Technique technique, String written) {
  final problems = <String>[];
  for (final e in technique.examples) {
    final prefix = switch (e.kind) {
      ExampleKind.good => 'good-',
      ExampleKind.bad => 'bad-',
      ExampleKind.workaround => Workaround.slugPrefix,
    };
    if (!e.slug.startsWith(prefix)) {
      problems.add(
        '${e.slug}: the slug of a ${e.kind.name} example '
        'starts with "$prefix"',
      );
    }
    if (e.gap case final gap? when gap.trim().isEmpty || !gap.endsWith('.')) {
      problems.add('${e.slug}: the gap is one sentence');
    }
  }
  final found = technique.examples.any((e) => e.kind == ExampleKind.workaround);
  if (found) {
    final web = technique.statusFor(AppPlatform.web).applicability;
    if (web != Applicability.limitation) {
      problems.add(
        'a workaround belongs in an entry that is a limitation on '
        'the web, and this one is ${web.name}',
      );
    }
    if (!written.contains('\n## Workarounds\n')) {
      problems.add('the doc has no "## Workarounds" section');
    }
    if (!written.contains(Workaround.firstSentence)) {
      problems.add('the doc does not carry the label');
    }
  } else if (written.contains('\n## Workarounds\n')) {
    problems.add(
      'the doc has a "## Workarounds" section and the catalog has '
      'no workaround',
    );
  }
  return problems;
}
