import 'package:flutter_a11y_techniques/catalog/technique.dart';

import 'doc_sections.dart';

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
  final registered = [
    for (final e in technique.examples)
      if (e.kind == ExampleKind.workaround) e.slug,
  ]..sort();
  if (registered.isNotEmpty) {
    final web = technique.statusFor(AppPlatform.web).applicability;
    if (web != Applicability.limitation) {
      problems.add(
        'a workaround belongs in an entry that is a limitation on '
        'the web, and this one is ${web.name}',
      );
    }
  }
  final section = docSection(written, '## Workarounds');
  if (section == null) {
    if (registered.isNotEmpty) {
      problems.add('the doc has no "## Workarounds" section');
    }
  } else if (registered.isEmpty) {
    problems.add(
      'the doc has a "## Workarounds" section and the catalog has '
      'no workaround',
    );
  } else {
    if (!section.contains(Workaround.firstSentence)) {
      problems.add('the "## Workarounds" section does not carry the label');
    }
    final rows = slugRows(section)..sort();
    if (rows.join(', ') != registered.join(', ')) {
      problems.add(
        'the rows of the "## Workarounds" section are [${rows.join(', ')}] '
        'and the workarounds in the catalog are [${registered.join(', ')}]',
      );
    }
  }
  for (final heading in ['## Good examples', '## Bad examples']) {
    for (final slug in slugRows(docSection(written, heading) ?? '')) {
      if (slug.startsWith(Workaround.slugPrefix) || registered.contains(slug)) {
        problems.add('$slug: a workaround is not a row of "$heading"');
      }
    }
  }
  return problems;
}
