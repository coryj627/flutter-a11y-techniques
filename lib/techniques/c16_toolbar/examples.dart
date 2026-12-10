import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../catalog/test_id.dart';

// #region shared
/// The name of every example's toolbar.
const _toolbarName = 'Note actions';

/// What an example builds for its toolbar, from the note's state [note].
typedef _ToolbarBuilder = Widget Function(
  BuildContext context,
  _NoteState note,
);

/// A note: its title, a toolbar of three icon buttons, Copy, Share and
/// Print, the note's text, a line that lists the buttons pressed ("Pressed:
/// none", "Pressed: Copy, Share"), so that people and tests can see which
/// button a key or a tap reached, and a button, Save, that stands for the
/// rest of the screen after the toolbar.
class _Note extends StatefulWidget {
  const _Note({required this.slug, required this.toolbar});

  final String slug;
  final _ToolbarBuilder toolbar;

  @override
  State<_Note> createState() => _NoteState();
}

class _NoteState extends State<_Note> {
  final List<String> _pressed = [];

  /// Adds [button] to the line of buttons pressed.
  void pressed(String button) => setState(() => _pressed.add(button));

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c16-${widget.slug}-$part';

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Shopping list', style: Theme.of(context).textTheme.titleMedium),
        widget.toolbar(context, this),
        const Text('Eggs, bread, apples.'),
        Semantics(
          key: ValueKey<String>(id('pressed')),
          identifier: id('pressed'),
          child: Text(
            'Pressed: ${_pressed.isEmpty ? 'none' : _pressed.join(', ')}',
          ),
        ),
        TestId(
          id('save'),
          child: TextButton(
            onPressed: () => pressed('Save'),
            child: const Text('Save'),
          ),
        ),
      ],
    );
  }
}

/// The toolbar's three buttons, in order: the test identifier's part, the
/// name, and the icon.
const _buttons = [
  ('copy', 'Copy', Icons.copy),
  ('share', 'Share', Icons.share),
  ('print', 'Print', Icons.print),
];

/// One of the toolbar's buttons: an `IconButton`, named by its `tooltip`,
/// unless [named] is false.
Widget _iconButton(
  _NoteState note,
  (String, String, IconData) button, {
  bool named = true,
}) {
  final (part, name, icon) = button;
  return TestId(
    note.id(part),
    child: IconButton(
      tooltip: named ? name : null,
      onPressed: () => note.pressed(name),
      icon: Icon(icon),
    ),
  );
}
// #endregion

// #region good-material
/// Material's `AppBar`, Flutter's toolbar widget, with the three buttons
/// as its `actions`, each an `IconButton` named by its `tooltip`. Its
/// title, "Note actions", is the visible label of the toolbar, kept from
/// being a heading and from naming the screen with
/// `excludeHeaderSemantics`; `primary: false` and
/// `automaticallyImplyLeading: false` make it a toolbar inside the screen,
/// with no status bar padding and no Back of its own. On Android and iOS
/// each button is one Tab stop, and the arrow keys move between them, by
/// the app's default shortcuts. On the web the toolbar is not a toolbar
/// (FL-790), the arrow keys scroll the page and each button is a Tab stop
/// (FL-791).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) =>
      _Note(slug: 'good-material', toolbar: _appBar);
}

Widget _appBar(BuildContext context, _NoteState note, {bool named = true}) =>
    AppBar(
      primary: false,
      automaticallyImplyLeading: false,
      excludeHeaderSemantics: true,
      title: const Text(_toolbarName),
      actions: [
        for (final (i, button) in _buttons.indexed)
          // The last button is unnamed in bad-unnamed.
          _iconButton(note, button, named: named || i < _buttons.length - 1),
      ],
    );
// #endregion

// #region good-widgets
/// The three buttons in a `Row`, in a group named "Note actions" with
/// `Semantics(container:, label:)`, in a `FocusScope` whose node keeps the
/// arrow keys in the group (`directionalTraversalEdgeBehavior: stop`) and
/// lets Tab leave it (`traversalEdgeBehavior: parentScope`), and a
/// `FocusTraversalGroup`. `Shortcuts` maps the Left and Right arrow keys to
/// `DirectionalFocusIntent`, which the app's default actions move focus
/// with: on Android and iOS that is already the default, and on the web,
/// where the default is to scroll, it makes the arrow keys move between the
/// buttons. Each button is still a Tab stop of its own (FL-791), and the
/// group is a group, not a toolbar, on the web (FL-790).
class GoodWidgets extends StatelessWidget {
  const GoodWidgets({super.key});

  @override
  Widget build(BuildContext context) => _Note(
    slug: 'good-widgets',
    toolbar: (context, note) => _Group(note: note),
  );
}

class _Group extends StatefulWidget {
  const _Group({required this.note});

  final _NoteState note;

  @override
  State<_Group> createState() => _GroupState();
}

class _GroupState extends State<_Group> {
  // At the first and the last button an arrow key stops; Tab and Shift+Tab
  // go on to the screen's other controls.
  final _scope = FocusScopeNode(
    debugLabel: 'Note actions',
    traversalEdgeBehavior: TraversalEdgeBehavior.parentScope,
    directionalTraversalEdgeBehavior: TraversalEdgeBehavior.stop,
  );

  @override
  void dispose() {
    _scope.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final note = widget.note;
    return Semantics(
      key: ValueKey<String>(note.id('toolbar')),
      identifier: note.id('toolbar'),
      container: true,
      explicitChildNodes: true,
      label: _toolbarName,
      child: Shortcuts(
        shortcuts: const {
          SingleActivator(LogicalKeyboardKey.arrowLeft): DirectionalFocusIntent(
            TraversalDirection.left,
          ),
          SingleActivator(LogicalKeyboardKey.arrowRight):
              DirectionalFocusIntent(TraversalDirection.right),
        },
        child: FocusScope(
          node: _scope,
          child: FocusTraversalGroup(
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final button in _buttons) _iconButton(note, button),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
// #endregion

// #region bad-unnamed
/// `good-material` with no `tooltip` on Print.
class BadUnnamed extends StatelessWidget {
  const BadUnnamed({super.key});

  // Defect: Print has an icon and no name. A screen reader says "button"
  // and nothing else.
  @override
  Widget build(BuildContext context) => _Note(
    slug: 'bad-unnamed',
    toolbar: (context, note) => _appBar(context, note, named: false),
  );
}
// #endregion

// #region bad-no-keyboard
/// The three icons drawn with `GestureDetector`, each given a button's
/// semantics by hand: a screen reader finds them, and a tap presses them.
class BadNoKeyboard extends StatelessWidget {
  const BadNoKeyboard({super.key});

  // Defect: nothing here takes keyboard focus. Tab goes past the toolbar,
  // and the keyboard cannot press its buttons.
  @override
  Widget build(BuildContext context) => _Note(
    slug: 'bad-no-keyboard',
    toolbar: (context, note) => Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (final (part, name, icon) in _buttons)
          TestId(
            note.id(part),
            child: Semantics(
              button: true,
              label: name,
              child: GestureDetector(
                onTap: () => note.pressed(name),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Icon(icon),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}
// #endregion
