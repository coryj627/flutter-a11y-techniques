/// The text of the section of [source] that starts with the line [heading],
/// to the next heading of the same level or higher; null if there is none.
String? docSection(String source, String heading) {
  final start = source.indexOf('\n$heading\n');
  if (start < 0) return null;
  final level = heading.indexOf(' ');
  final next = RegExp(
    '^#{1,$level} ',
    multiLine: true,
  ).allMatches(source).map((m) => m.start).where((i) => i > start + 1);
  return source.substring(start + 1, next.isEmpty ? null : next.first);
}

/// The slug that starts each table row of [section], in order.
List<String> slugRows(String section) => [
  for (final m in RegExp(
    r'^\| *`([a-z0-9-]+)`',
    multiLine: true,
  ).allMatches(section))
    m.group(1)!,
];
