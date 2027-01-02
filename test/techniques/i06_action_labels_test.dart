import 'dart:typed_data' show Int32List;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter_a11y_techniques/catalog/technique.dart';
import 'package:flutter_a11y_techniques/techniques/i06_action_labels/i06_action_labels.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/examples.dart';

/// L1 for I06 Action labels (docs/specs/I06-action-labels.md).
///
/// `getSemanticsData()` works a node's labels out when it is asked, so it
/// always gives the label that the code has set, also where Android still
/// has the one before (FL-280). What is sent is therefore read as well, from
/// the updates that the framework builds for the engine: [_sent].
final _open = exampleOpener(i06ActionLabels);

const _good = [
  'good-button',
  'good-long-press',
  'good-state',
  'good-cupertino',
];
const _bad = [
  'bad-label-lost',
  'bad-gesture-in-label',
  'bad-sentence-label',
  'bad-stale-label',
  'bad-long-press-unlabelled',
];

/// slug -> the control's identifier; `bad-label-lost` has none, since a
/// `TestId` would merge its label onto the button.
const _controls = {
  'good-button': 'i06-good-button-order',
  'good-long-press': 'i06-good-long-press-message',
  'good-state': 'i06-good-state-downloads',
  'good-cupertino': 'i06-good-cupertino-card',
  'bad-gesture-in-label': 'i06-bad-gesture-in-label-order',
  'bad-sentence-label': 'i06-bad-sentence-label-order',
  'bad-stale-label': 'i06-bad-stale-label-downloads',
  'bad-long-press-unlabelled': 'i06-bad-long-press-unlabelled-message',
};

/// The labels sent for each node, by its id, since the last [_clearSent].
final _sent = <int, Map<SemanticsAction, String>>{};

void _clearSent() => _sent.clear();

/// One label as it is sent: its text, and the action that it is for.
typedef _SentAction = ({String? hint, int overrideId});

/// The labels that a node sent with the action ids [ids] has, from the
/// [actions] sent in the same update and from nothing else: an id with no
/// update of its own, no text or no such action throws.
Map<SemanticsAction, String> _resolve(
  Iterable<int> ids,
  Map<int, _SentAction> actions,
) => {
  for (final id in ids)
    SemanticsAction.values.singleWhere(
      (action) => action.index == actions[id]!.overrideId,
    ): actions[id]!.hint!,
};

/// Passes everything on to the engine's own builder and notes the labels.
/// There is one builder for each update.
class _Recorder implements ui.SemanticsUpdateBuilder {
  final _real = ui.SemanticsUpdateBuilder();
  final _nodes = <int, List<int>>{};
  final _actions = <int, _SentAction>{};

  @override
  void updateCustomAction({
    required int id,
    String? label,
    String? hint,
    int overrideId = -1,
  }) {
    _actions[id] = (hint: hint, overrideId: overrideId);
    _real.updateCustomAction(
      id: id,
      label: label,
      hint: hint,
      overrideId: overrideId,
    );
  }

  @override
  ui.SemanticsUpdate build() {
    for (final MapEntry(key: node, value: ids) in _nodes.entries) {
      _sent[node] = _resolve(ids, _actions);
    }
    return _real.build();
  }

  @override
  dynamic noSuchMethod(Invocation invocation) {
    if (invocation.memberName != #updateNode) {
      return super.noSuchMethod(invocation);
    }
    final args = invocation.namedArguments;
    _nodes[args[#id] as int] = (args[#additionalActions] as Int32List).toList();
    Function.apply(_real.updateNode, const [], args);
  }
}

class _RecordingBinding extends AutomatedTestWidgetsFlutterBinding {
  @override
  ui.SemanticsUpdateBuilder createSemanticsUpdateBuilder() => _Recorder();
}

/// The labels of [data]'s tap and long press, by the action.
Map<SemanticsAction, String> _labels(SemanticsData data) => {
  for (final id in data.customSemanticsActionIds ?? const <int>[])
    if (CustomSemanticsAction.getAction(id) case CustomSemanticsAction(
      action: final action?,
      hint: final hint?,
    ))
      action: hint,
};

SemanticsNode _node(String slug) =>
    nodeById(_controls[slug]!).evaluate().single;

Map<SemanticsAction, String> _labelsOf(String slug) =>
    _labels(_node(slug).getSemanticsData());

String _line(WidgetTester tester, String slug, String part) => tester
    .widget<Text>(
      find.descendant(of: byId('i06-$slug-$part'), matching: find.byType(Text)),
    )
    .data!;

Future<void> _act(
  WidgetTester tester,
  String slug,
  SemanticsAction action,
) async {
  final node = _node(slug);
  node.owner!.performAction(node.id, action);
  await tester.pumpAndSettle();
}

const _tap = SemanticsAction.tap;
const _hold = SemanticsAction.longPress;

void main() {
  _RecordingBinding();

  test('the technique has the examples named in the spec', () {
    expect(i06ActionLabels.examples.map((e) => e.slug), [..._good, ..._bad]);
    expect(_good, [
      for (final e in i06ActionLabels.examples)
        if (e.kind == ExampleKind.good) e.slug,
    ]);
    // No good example is hand-built (docs/custom-solutions.md).
    expect(
      i06ActionLabels.examples.where((e) => e.customSolution != null),
      isEmpty,
    );
  });

  // The negative control of what the tests below read as sent.
  test('a label that is not sent, or sent for another action, is seen', () {
    final tap = (hint: 'open message', overrideId: _tap.index);
    final hold = (hint: 'pin message', overrideId: _hold.index);
    expect(_resolve([1, 2], {1: tap, 2: hold}), {
      _tap: 'open message',
      _hold: 'pin message',
    });
    expect(() => _resolve([1, 2], {1: tap}), throwsA(isA<TypeError>()));
    expect(
      () => _resolve([1], {1: (hint: null, overrideId: _tap.index)}),
      throwsA(isA<TypeError>()),
    );
    expect(
      () => _resolve([1], {1: (hint: 'open message', overrideId: -1)}),
      throwsStateError,
    );
    expect(
      _resolve([1], {1: (hint: 'open message', overrideId: _hold.index)}),
      isNot({_tap: 'open message'}),
    );
  });

  group('good examples', () {
    for (final slug in _good) {
      for (final brightness in Brightness.values) {
        testWidgets('$slug meets the guidelines (${brightness.name})', (
          tester,
        ) async {
          final handle = tester.ensureSemantics();
          await _open(tester, slug, brightness: brightness);
          await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
          await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
          await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
          await expectLater(tester, meetsGuideline(textContrastGuideline));
          handle.dispose();
        });
      }

      testWidgets('$slug does not overflow at 200% text on a phone', (
        tester,
      ) async {
        tester.view.physicalSize = const Size(320, 640);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.reset);
        await _open(tester, slug, textScale: 2);
        expect(tester.takeException(), isNull);
      });
    }
  });

  group('the labels are on the control that acts (R1, R2, R4)', () {
    for (final (slug, name, labels) in [
      ('good-button', 'Order 1042', {_tap: 'show order details'}),
      (
        'good-long-press',
        'Ana Ruiz\nLunch on Friday?',
        {_tap: 'open message', _hold: 'pin message'},
      ),
      ('good-state', 'Downloads\nPaused', {_tap: 'resume downloads'}),
      ('good-cupertino', 'Visa ending 4242', {_tap: 'change payment card'}),
      // The defects of the next two are the words.
      (
        'bad-gesture-in-label',
        'Order 1042',
        {_tap: 'double-tap to show order details'},
      ),
      ('bad-sentence-label', 'Order 1042', {_tap: 'Shows the order details.'}),
      ('bad-stale-label', 'Downloads', {_tap: 'resume downloads'}),
      // The defect: the long press has no label.
      (
        'bad-long-press-unlabelled',
        'Ana Ruiz\nLunch on Friday?',
        {_tap: 'open message'},
      ),
    ]) {
      testWidgets(slug, (tester) async {
        final handle = tester.ensureSemantics();
        _clearSent();
        await _open(tester, slug);
        final data = _node(slug).getSemanticsData();
        expect(data.label, name);
        expect(data.flagsCollection.isButton, isTrue);
        expect(data.hasAction(_tap), isTrue);
        expect(data.hasAction(_hold), slug.contains('long-press'));
        // The label is no part of the name, and no hint (S15).
        expect(data.hint, isEmpty);
        expect(_labels(data), labels);
        expect(_sent[_node(slug).id], labels);
        // No other node has one.
        expect(
          semanticsNodes(tester).where((n) => _labels(n).isNotEmpty),
          hasLength(1),
        );
        handle.dispose();
      });
    }

    for (final slug in _good) {
      testWidgets('$slug: a label goes on from "Double-tap to" (R3)', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        for (final label in _labelsOf(slug).values) {
          expect(label, matches(RegExp(r'^[a-z]+ [a-z ]+$')));
          expect(label, isNot(contains(RegExp('tap|press|hold|swipe'))));
        }
        handle.dispose();
      });
    }
  });

  group('each action does what its label says', () {
    for (final (slug, action, did) in [
      ('good-button', _tap, 'order details shown'),
      ('good-long-press', _tap, 'message opened'),
      ('good-long-press', _hold, 'message pinned'),
      ('good-state', _tap, 'downloads resumed'),
      ('good-cupertino', _tap, 'payment card changed'),
      ('bad-gesture-in-label', _tap, 'order details shown'),
      ('bad-sentence-label', _tap, 'order details shown'),
      ('bad-long-press-unlabelled', _tap, 'message opened'),
      ('bad-long-press-unlabelled', _hold, 'message pinned'),
    ]) {
      testWidgets('$slug ${action.name}: $did', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await _act(tester, slug, action);
        expect(_line(tester, slug, 'last'), 'Last action: $did');
        expect(_line(tester, slug, 'count'), 'Actions: 1');
        // The same by touch.
        final control = byId(_controls[slug]!);
        await (action == _tap
            ? tester.tap(control)
            : tester.longPress(control));
        await tester.pumpAndSettle();
        expect(_line(tester, slug, 'count'), 'Actions: 2');
        handle.dispose();
      });
    }

    for (final slug in ['good-long-press', 'bad-long-press-unlabelled']) {
      testWidgets('$slug: the button pins as the long press does', (
        tester,
      ) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        expect(dataById('i06-$slug-pin').label, 'Pin message');
        await tester.tap(byId('i06-$slug-pin'));
        await tester.pumpAndSettle();
        expect(_line(tester, slug, 'last'), 'Last action: message pinned');
        expect(dataById('i06-$slug-pin').label, 'Unpin message');
        handle.dispose();
      });
    }
  });

  group('the keyboard', () {
    for (final (slug, id, key, did) in [
      for (final key in [
        LogicalKeyboardKey.enter,
        LogicalKeyboardKey.space,
      ]) ...[
        ('good-button', 'i06-good-button-order', key, 'order details shown'),
        (
          'good-long-press',
          'i06-good-long-press-message',
          key,
          'message opened',
        ),
        ('good-long-press', 'i06-good-long-press-pin', key, 'message pinned'),
        ('good-state', 'i06-good-state-downloads', key, 'downloads resumed'),
        (
          'good-cupertino',
          'i06-good-cupertino-card',
          key,
          'payment card changed',
        ),
      ],
    ]) {
      testWidgets('Tab reaches $id and ${key.debugName} acts', (tester) async {
        final handle = tester.ensureSemantics();
        await _open(tester, slug);
        await tabTo(tester, id);
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
        expect(_line(tester, slug, 'last'), 'Last action: $did');
        handle.dispose();
      });
    }
  });

  group('a label that changes (R5)', () {
    testWidgets('good-state: the new label is sent, with the new name', (
      tester,
    ) async {
      const slug = 'good-state';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final (label, name) in [
        ('pause downloads', 'Downloads\nRunning'),
        ('resume downloads', 'Downloads\nPaused'),
      ]) {
        _clearSent();
        await _act(tester, slug, _tap);
        expect(_node(slug).getSemanticsData().label, name);
        expect(_labelsOf(slug), {_tap: label});
        expect(_sent[_node(slug).id], {_tap: label});
      }
      handle.dispose();
    });

    testWidgets('good-long-press: so is the label of the long press', (
      tester,
    ) async {
      const slug = 'good-long-press';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final (label, name) in [
        ('unpin message', 'Ana Ruiz\nLunch on Friday? Pinned'),
        ('pin message', 'Ana Ruiz\nLunch on Friday?'),
      ]) {
        _clearSent();
        await _act(tester, slug, _hold);
        expect(_node(slug).getSemanticsData().label, name);
        expect(_labelsOf(slug), {_tap: 'open message', _hold: label});
        expect(_sent[_node(slug).id], {_tap: 'open message', _hold: label});
      }
      handle.dispose();
    });

    // FL-280, written to fail when Flutter sends a label that changes alone.
    testWidgets('bad-stale-label: the code changes the label and nothing is '
        'sent for the row', (tester) async {
      const slug = 'bad-stale-label';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      for (final (label, state) in [
        ('pause downloads', 'Running'),
        ('resume downloads', 'Paused'),
      ]) {
        _clearSent();
        await _act(tester, slug, _tap);
        // The positive controls: the state changed and was sent, and the
        // framework's own node has the new label.
        expect(_line(tester, slug, 'state'), state);
        expect(
          _sent.keys,
          contains(nodeById('i06-$slug-state').evaluate().single.id),
        );
        expect(_labelsOf(slug), {_tap: label});
        expect(_sent.keys, isNot(contains(_node(slug).id)));
      }
      handle.dispose();
    });

    testWidgets('bad-stale-label: keyboard focus on the row, which changes '
        'its node, sends the label', (tester) async {
      const slug = 'bad-stale-label';
      final handle = tester.ensureSemantics();
      await _open(tester, slug);
      await _act(tester, slug, _tap);
      _clearSent();
      await tabTo(tester, _controls[slug]!);
      expect(_sent[_node(slug).id], {_tap: 'pause downloads'});
      handle.dispose();
    });
  });

  // What FL-040, FL-267 and FL-910 say of Flutter beyond the examples.
  group('which widgets take a label put round them', () {
    Future<void> pump(
      WidgetTester tester,
      Widget child, {
      bool material3 = true,
    }) => tester.pumpWidget(
      MaterialApp(
        theme: ThemeData(useMaterial3: material3),
        home: Scaffold(body: SingleChildScrollView(child: child)),
      ),
    );

    /// The nodes that a tap can be performed on, each with its labels.
    List<(String, Map<SemanticsAction, String>)> taps(WidgetTester tester) => [
      for (final n in semanticsNodes(tester))
        if (n.hasAction(_tap)) (n.label, _labels(n)),
    ];

    const icon = Icon(Icons.star, semanticLabel: 'Star');
    for (final material3 in [true, false]) {
      testWidgets('IconButton and ExpandIcon, useMaterial3: $material3: '
          '${material3 ? 'lost without a merge' : 'kept'}', (tester) async {
        final handle = tester.ensureSemantics();
        final button = Semantics(
          onTapHint: 'show order details',
          child: IconButton(onPressed: () {}, icon: icon),
        );
        await pump(tester, button, material3: material3);
        expect(taps(tester).single.$1, 'Star');
        expect(
          taps(tester).single.$2,
          material3 ? isEmpty : {_tap: 'show order details'},
        );
        await pump(tester, MergeSemantics(child: button), material3: material3);
        expect(taps(tester).single.$2, {_tap: 'show order details'});

        await pump(tester, ExpandIcon(onPressed: (_) {}), material3: material3);
        expect(taps(tester).single.$2, material3 ? isEmpty : {_tap: 'Expand'});
        handle.dispose();
      });
    }

    testWidgets('a ListTile with a button in it: with no merge each tap is '
        'there; with one only the first', (tester) async {
      final handle = tester.ensureSemantics();
      final did = <String>[];
      final tile = Semantics(
        onTapHint: 'open message',
        child: ListTile(
          title: const Text('Ana Ruiz'),
          onTap: () => did.add('open'),
          trailing: IconButton(onPressed: () => did.add('star'), icon: icon),
        ),
      );
      // Each node that is sent: the platform has none for a merged one.
      Future<void> tapAll() async {
        final sent = find.semantics
            .byPredicate(
              (n) =>
                  !n.isMergedIntoParent && n.getSemanticsData().hasAction(_tap),
            )
            .evaluate()
            .toList();
        for (final n in sent) {
          n.owner!.performAction(n.id, _tap);
          await tester.pumpAndSettle();
        }
      }

      await pump(tester, tile);
      expect(taps(tester).map((n) => n.$1), ['Ana Ruiz', 'Star']);
      expect(taps(tester).first.$2, {_tap: 'open message'});
      expect(taps(tester).last.$2, isEmpty);
      await tapAll();
      expect(did, ['open', 'star']);

      did.clear();
      await pump(tester, MergeSemantics(child: tile));
      expect(taps(tester).map((n) => n.$1), ['Ana Ruiz\nStar']);
      await tapAll();
      expect(did, ['open']);
      handle.dispose();
    });

    testWidgets('ExpansionPanelList: "Expand" is a name by default, and the '
        'label of the tap with canTapOnHeader', (tester) async {
      final handle = tester.ensureSemantics();
      for (final onHeader in [false, true]) {
        await pump(
          tester,
          ExpansionPanelList(
            expansionCallback: (_, _) {},
            children: [
              ExpansionPanel(
                canTapOnHeader: onHeader,
                headerBuilder: (_, _) => const Text('Shipping'),
                body: const Text('Body'),
              ),
            ],
          ),
        );
        expect(taps(tester).single.$1, onHeader ? 'Shipping' : '');
        expect(taps(tester).single.$2, onHeader ? {_tap: 'Expand'} : isEmpty);
        expect(
          semanticsNodes(tester).where((n) => n.label == 'Expand'),
          hasLength(onHeader ? 0 : 1),
        );
      }
      handle.dispose();
    });
  });

  // FL-040, written to fail when the label reaches the button.
  testWidgets('bad-label-lost: the button has no label; a node that does '
      'nothing has it', (tester) async {
    final handle = tester.ensureSemantics();
    await _open(tester, 'bad-label-lost');
    final button = semanticsNodes(tester)
        .singleWhere((n) => n.label == 'Order 1042');
    expect(button.flagsCollection.isButton, isTrue);
    expect(button.hasAction(_tap), isTrue);
    expect(_labels(button), isEmpty);
    final labelled = semanticsNodes(tester)
        .singleWhere((n) => _labels(n).isNotEmpty);
    expect(_labels(labelled), {_tap: 'show order details'});
    expect(labelled.hasAction(_tap), isFalse);
    await tester.tap(find.text('Order 1042'));
    await tester.pumpAndSettle();
    expect(
      _line(tester, 'bad-label-lost', 'last'),
      'Last action: order details shown',
    );
    handle.dispose();
  });
}
