import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// #region shared
/// The sheet's title: its name, and the heading at its top.
const _title = 'Sort trails';

/// Shows the sheet over [trails]' screen, and completes once it has gone,
/// however it was closed. Each example shows it its own way.
typedef _ShowSheet = Future<void> Function(
  BuildContext context,
  _TrailsState trails,
);

/// A list of trails, sorted by distance or by length: a button, Change
/// order, that opens the sheet where the order is chosen; a line that says
/// the order, which the sheet changes; a second button, Filter, that stands
/// for the rest of the screen behind the sheet; a count of the times the
/// sheet has been closed, so that people and tests can see that a key or a
/// gesture closed it; and a line that lists the buttons pressed, so that
/// they can see which button a key reached, Filter behind the sheet
/// included.
class _Trails extends StatefulWidget {
  const _Trails({required this.slug, required this.show});

  final String slug;
  final _ShowSheet show;

  @override
  State<_Trails> createState() => _TrailsState();
}

class _TrailsState extends State<_Trails> {
  String _order = 'distance';
  int _closed = 0;
  bool _showing = false;
  final List<String> _pressed = [];

  /// Adds [button] to the line of buttons pressed.
  void pressed(String button) => setState(() => _pressed.add(button));

  /// Sorts the trails by [order], chosen with the sheet's [button].
  void choose(String order, String button) => setState(() {
    _order = order;
    _pressed.add(button);
  });

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c10-${widget.slug}-$part';

  Future<void> _show() async {
    // One sheet at a time: where keyboard focus stays on the screen (the
    // persistent sheet), Enter could press Change order again.
    if (_showing) return;
    _showing = true;
    await widget.show(context, this);
    _showing = false;
    if (mounted) setState(() => _closed++);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text(
          'Ridge camp trails',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        Semantics(
          key: ValueKey<String>(id('order')),
          identifier: id('order'),
          child: Text('Sorted by $_order'),
        ),
        TestId(
          id('open'),
          child: OutlinedButton(
            onPressed: _show,
            child: const Text('Change order'),
          ),
        ),
        // The rest of the screen, behind the sheet while it is open: it
        // must be out of reach then, for the keyboard and for screen
        // readers.
        TestId(
          id('filter'),
          child: OutlinedButton(
            onPressed: () => pressed('Filter'),
            child: const Text('Filter'),
          ),
        ),
        Semantics(
          key: ValueKey<String>(id('count')),
          identifier: id('count'),
          child: Text('Closed: $_closed'),
        ),
        Semantics(
          key: ValueKey<String>(id('pressed')),
          identifier: id('pressed'),
          child: Text(
            'Pressed: ${_pressed.isEmpty ? 'none' : _pressed.join(', ')}',
          ),
        ),
      ],
    );
  }
}

/// What every example's sheet holds: its title as a level-2 heading and
/// two buttons, By distance and By length, that sort the trails and close
/// the sheet. The title is a node of its own (`container: true`) and a
/// heading (S05 R5). The buttons scroll when large text makes the sheet
/// taller than its room; the title stays outside the scroll view, so that
/// on the web the browser's focus can go to it when the sheet opens
/// (FL-702). [cupertino] uses Cupertino's buttons and text style.
///
/// [close] closes the sheet: it pops the sheet's route.
Widget _content(
  BuildContext context,
  _TrailsState trails,
  VoidCallback close, {
  bool cupertino = false,
}) {
  Widget option(String order, String text) {
    void choose() {
      trails.choose(order, text);
      close();
    }

    return TestId(
      trails.id(order),
      child: cupertino
          // Flutter 3.47.5: on the web Enter is ButtonActivateIntent, which
          // CupertinoButton does not handle (FL-002, as in C01's
          // good-cupertino); Space works.
          ? Actions(
              actions: {
                ButtonActivateIntent: CallbackAction<ButtonActivateIntent>(
                  onInvoke: (_) {
                    choose();
                    return null;
                  },
                ),
              },
              child: CupertinoButton(
                onPressed: choose,
                // Cupertino's default focus ring is under 3:1 on a light
                // page (FL-431).
                focusColor: CupertinoColors.label.resolveFrom(context),
                child: Text(text),
              ),
            )
          : TextButton(onPressed: choose, child: Text(text)),
    );
  }

  final content = Padding(
    padding: EdgeInsets.fromLTRB(24, cupertino ? 24 : 0, 24, 24),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 12,
      children: [
        Semantics(
          container: true,
          headingLevel: 2,
          key: ValueKey<String>(trails.id('title')),
          identifier: trails.id('title'),
          child: Text(
            _title,
            style: cupertino
                ? CupertinoTheme.of(context).textTheme.navTitleTextStyle
                : Theme.of(context).textTheme.titleLarge,
          ),
        ),
        Flexible(
          child: SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                option('distance', 'By distance'),
                option('length', 'By length'),
              ],
            ),
          ),
        ),
      ],
    ),
  );
  return cupertino
      ? DefaultTextStyle(
          style: CupertinoTheme.of(context).textTheme.textStyle,
          child: content,
        )
      : content;
}

/// The sheet's content as a modal dialog named by its title: one node with
/// the dialog role (`SemanticsRole.dialog`, which is `role="dialog"` and
/// `aria-modal="true"` on the web) that scopes a route of its own and names
/// it with the title (`scopesRoute`, `explicitChildNodes`, `namesRoute`,
/// `label`: the `Semantics` that `AlertDialog` puts round its own content),
/// with the test identifier `c10-<slug>-sheet` in the same `Semantics`.
/// Neither sheet gives its content a dialog role or names it by its title
/// (FL-740).
Widget _dialog(_TrailsState trails, Widget content) => Semantics(
  key: ValueKey<String>(trails.id('sheet')),
  identifier: trails.id('sheet'),
  container: true,
  role: SemanticsRole.dialog,
  scopesRoute: true,
  explicitChildNodes: true,
  namesRoute: true,
  label: _title,
  child: content,
);

/// The Material sheet of the examples, shown with `showModalBottomSheet`
/// with its drag handle; [named] gives its content the dialog role and the
/// title as its name; [isDismissible] is `showModalBottomSheet`'s.
Future<void> _materialSheet(
  BuildContext context,
  _TrailsState trails, {
  required bool named,
  bool isDismissible = true,
}) => showModalBottomSheet<void>(
  context: context,
  showDragHandle: true,
  isDismissible: isDismissible,
  builder: (context) {
    final content = _content(
      context,
      trails,
      () => Navigator.of(context).pop(),
    );
    return named ? _dialog(trails, content) : content;
  },
);
// #endregion

// #region good-material
/// `showModalBottomSheet` with its drag handle. The route makes it modal:
/// the screen behind it leaves the semantics tree, keyboard focus goes into
/// the sheet, Escape, Back, a tap on the scrim and the screen readers'
/// dismiss commands close it, and focus goes back to Change order when it
/// closes. The drag handle is a button, Dismiss, that closes it. The
/// content is given the dialog role and its title as its name with one
/// `Semantics`, as `AlertDialog` names itself: the sheet has neither of its
/// own (FL-740).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trails(
      slug: 'good-material',
      show: (context, trails) => _materialSheet(context, trails, named: true),
    );
  }
}
// #endregion

// #region good-cupertino
/// `showCupertinoModalPopup` with a `CupertinoPopupSurface`, iOS's sheet
/// of choices drawn from the bottom of the screen. The route makes it
/// modal, as `showModalBottomSheet`'s does, and a tap on its barrier,
/// Escape and Back close it. Its content is given the dialog role and its
/// title as its name with the same `Semantics` as good-material: the popup
/// has no route semantics at all (FL-740).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trails(
      slug: 'good-cupertino',
      show: (context, trails) => showCupertinoModalPopup<void>(
        context: context,
        builder: (context) => _dialog(
          trails,
          CupertinoPopupSurface(
            child: SafeArea(
              top: false,
              child: _content(
                context,
                trails,
                () => Navigator.of(context).pop(),
                cupertino: true,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
// #endregion

// #region bad-unnamed
/// `good-material` without the `Semantics` round its content: the sheet as
/// `showModalBottomSheet` gives it, with no dialog role and no name of its
/// own.
class BadUnnamed extends StatelessWidget {
  const BadUnnamed({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trails(
      slug: 'bad-unnamed',
      show: (context, trails) => _materialSheet(context, trails, named: false),
    );
  }
}
// #endregion

// #region bad-not-dismissible
/// `good-material` shown with `isDismissible: false`: Escape does not
/// close it, and neither does a tap on the scrim or a screen reader's
/// dismiss action.
class BadNotDismissible extends StatelessWidget {
  const BadNotDismissible({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trails(
      slug: 'bad-not-dismissible',
      show: (context, trails) =>
          _materialSheet(context, trails, named: true, isDismissible: false),
    );
  }
}
// #endregion

// #region bad-persistent
/// The same choice in a persistent sheet, `showBottomSheet`, which is not
/// modal: it has no barrier and takes no focus, so the screen behind it
/// stays in reach, and Escape does not close it. Back does: the sheet is a
/// local history entry of the screen.
class BadPersistent extends StatelessWidget {
  const BadPersistent({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trails(
      slug: 'bad-persistent',
      show: (context, trails) => showBottomSheet(
        context: context,
        showDragHandle: true,
        builder: (context) =>
            _content(context, trails, () => Navigator.of(context).pop()),
      ).closed,
    );
  }
}
// #endregion
