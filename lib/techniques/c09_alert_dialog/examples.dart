import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// #region shared
/// The alert's title: its name, and the heading at its top.
const _title = 'Delete 3 photos?';

/// What the alert says: why it asks.
const _message = 'They will be removed from Ridge loop and cannot be restored.';

/// What a choice in the alert did: the destructive action, or anything
/// else that closed it (Cancel, Escape, Back, a tap outside), which keeps
/// the photos.
enum _Answer { delete, cancel }

/// Shows the alert over [photos]'s screen and completes with the answer,
/// or with null when it was closed some other way. Each example shows it
/// its own way.
typedef _ShowAlert = Future<_Answer?> Function(
  BuildContext context,
  _PhotosState photos,
);

/// Three photos of a trip, with a button that asks before it deletes them,
/// and two counts: the deletions, and the times the alert was closed
/// without deleting, so that people and tests can see what each key,
/// gesture or button did.
class _Photos extends StatefulWidget {
  const _Photos({required this.slug, required this.show});

  final String slug;
  final _ShowAlert show;

  @override
  State<_Photos> createState() => _PhotosState();
}

class _PhotosState extends State<_Photos> {
  int _deleted = 0;
  int _cancelled = 0;

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c09-${widget.slug}-$part';

  Future<void> _ask() async {
    final answer = await widget.show(context, this);
    if (!mounted) return;
    setState(() {
      if (answer == _Answer.delete) {
        _deleted++;
      } else {
        _cancelled++;
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text(
          'Ridge loop photos',
          style: Theme.of(context).textTheme.titleMedium,
        ),
        const Text('3 photos selected.'),
        TestId(
          id('open'),
          child: OutlinedButton(
            onPressed: _ask,
            child: const Text('Delete photos'),
          ),
        ),
        Semantics(
          key: ValueKey<String>(id('cancelled')),
          identifier: id('cancelled'),
          child: Text('Cancelled: $_cancelled'),
        ),
        Semantics(
          key: ValueKey<String>(id('count')),
          identifier: id('count'),
          child: Text('Deleted: $_deleted'),
        ),
      ],
    );
  }
}

/// A Material alert's two buttons: Cancel, which keeps the photos, and
/// Delete. [focusFirst] is the one given `autofocus`, the control keyboard
/// focus goes to when the alert opens.
List<Widget> _actions(
  BuildContext context,
  _PhotosState photos, {
  required _Answer focusFirst,
}) => [
  TestId(
    photos.id('cancel'),
    child: TextButton(
      autofocus: focusFirst == _Answer.cancel,
      onPressed: () => Navigator.of(context).pop(_Answer.cancel),
      child: const Text('Cancel'),
    ),
  ),
  TestId(
    photos.id('delete'),
    child: TextButton(
      autofocus: focusFirst == _Answer.delete,
      onPressed: () => Navigator.of(context).pop(_Answer.delete),
      child: const Text('Delete'),
    ),
  ),
];

/// The alert's title as a level-2 heading (S05 R5): `AlertDialog` keeps its
/// title in a node of its own, but not as a heading.
Widget _heading(_PhotosState photos) => Semantics(
  key: ValueKey<String>(photos.id('title')),
  identifier: photos.id('title'),
  headingLevel: 2,
  child: const Text(_title),
);

Widget _body(_PhotosState photos) => Semantics(
  key: ValueKey<String>(photos.id('message')),
  identifier: photos.id('message'),
  child: const Text(_message),
);

/// The Material alert of the examples: a `Dialog` with [role] (the alert
/// dialog role, or `Dialog`'s default, the dialog role), named by its
/// title with `Semantics(namesRoute: true, label:)` on its own node, which
/// names the route on Android and iOS and the alert's element on the web
/// (FL-700), with the test identifier `c09-<slug>-dialog` on the same
/// `Semantics`. Inside, laid out as `AlertDialog` lays out its parts: the
/// title as a heading, the message, and Cancel and Delete, [focusFirst]
/// given focus when it opens.
///
/// Not `AlertDialog(semanticLabel:)`: `AlertDialog` puts a node of its own,
/// named by `semanticLabel` (or "Alert"), inside the alert to name the
/// route, and on the web that node is a named group, which VoiceOver
/// announced in place of the alert dialog (FL-700).
Widget _alert(
  BuildContext context,
  _PhotosState photos, {
  required SemanticsRole role,
  required _Answer focusFirst,
}) => Semantics(
  key: ValueKey<String>(photos.id('dialog')),
  identifier: photos.id('dialog'),
  namesRoute: true,
  label: _title,
  child: Dialog(
    semanticsRole: role,
    child: Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Semantics(
            container: true,
            child: DefaultTextStyle.merge(
              style: Theme.of(context).textTheme.headlineSmall,
              child: _heading(photos),
            ),
          ),
          Flexible(
            child: SingleChildScrollView(
              child: Semantics(container: true, child: _body(photos)),
            ),
          ),
          OverflowBar(
            alignment: MainAxisAlignment.end,
            spacing: 8,
            children: _actions(context, photos, focusFirst: focusFirst),
          ),
        ],
      ),
    ),
  ),
);
// #endregion

// #region good-material
/// `showDialog` with a `Dialog` given the alert dialog role, named by its
/// title, with keyboard focus put on Cancel, the choice that loses
/// nothing, as it opens. The
/// route makes it modal: the screen behind leaves the semantics tree, Tab
/// stays in the alert, Escape, Back and VoiceOver's escape gesture close
/// it as Cancel does, and focus goes back to Delete photos.
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return _Photos(
      slug: 'good-material',
      show: (context, photos) => showDialog<_Answer>(
        context: context,
        builder: (context) => _alert(
          context,
          photos,
          role: SemanticsRole.alertDialog,
          focusFirst: _Answer.cancel,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-unnamed
/// An `AlertDialog` with its own name: no `semanticLabel`, and nothing
/// round it but its test identifier. Android's route name is "Alert", and
/// on the web the alert has no name. Its parts and its focus are
/// `good-material`'s.
class BadUnnamed extends StatelessWidget {
  const BadUnnamed({super.key});

  @override
  Widget build(BuildContext context) {
    return _Photos(
      slug: 'bad-unnamed',
      show: (context, photos) => showDialog<_Answer>(
        context: context,
        builder: (context) => Semantics(
          key: ValueKey<String>(photos.id('dialog')),
          identifier: photos.id('dialog'),
          child: AlertDialog(
            title: _heading(photos),
            content: _body(photos),
            actions: _actions(context, photos, focusFirst: _Answer.cancel),
          ),
        ),
      ),
    );
  }
}
// #endregion

// #region bad-focus-on-delete
/// `good-material` with focus put on Delete as the alert opens: the first
/// Enter or Space deletes the photos.
class BadFocusOnDelete extends StatelessWidget {
  const BadFocusOnDelete({super.key});

  @override
  Widget build(BuildContext context) {
    return _Photos(
      slug: 'bad-focus-on-delete',
      show: (context, photos) => showDialog<_Answer>(
        context: context,
        builder: (context) => _alert(
          context,
          photos,
          role: SemanticsRole.alertDialog,
          focusFirst: _Answer.delete,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-dialog-role
/// `good-material` in a `Dialog` with its default role, the dialog role,
/// not the alert dialog role: named by its title, its title a heading and
/// its message a node of its own, as C08's modal dialog is.
class BadDialogRole extends StatelessWidget {
  const BadDialogRole({super.key});

  @override
  Widget build(BuildContext context) {
    return _Photos(
      slug: 'bad-dialog-role',
      show: (context, photos) => showDialog<_Answer>(
        context: context,
        builder: (context) => _alert(
          context,
          photos,
          role: SemanticsRole.dialog,
          focusFirst: _Answer.cancel,
        ),
      ),
    );
  }
}
// #endregion

// #region bad-cupertino
/// `showCupertinoDialog` with a `CupertinoAlertDialog`, as they come. Its
/// actions take no keyboard focus, and its barrier cannot be dismissed, so
/// no key answers it or closes it (FL-440, FL-480).
class BadCupertino extends StatelessWidget {
  const BadCupertino({super.key});

  @override
  Widget build(BuildContext context) {
    return _Photos(
      slug: 'bad-cupertino',
      show: (context, photos) => showCupertinoDialog<_Answer>(
        context: context,
        builder: (context) => CupertinoAlertDialog(
          title: _heading(photos),
          content: _body(photos),
          actions: [
            TestId(
              photos.id('cancel'),
              child: CupertinoDialogAction(
                onPressed: () => Navigator.of(context).pop(_Answer.cancel),
                child: const Text('Cancel'),
              ),
            ),
            TestId(
              photos.id('delete'),
              child: CupertinoDialogAction(
                isDestructiveAction: true,
                onPressed: () => Navigator.of(context).pop(_Answer.delete),
                child: const Text('Delete'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
// #endregion
