import 'dart:async';

import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// The dialog's title: its name, and the heading at its top.
const _title = 'Share Ridge loop';

/// What the dialog says.
const _message = 'Anyone with the link can see the route and the campsites.';

/// Shows the dialog over [trip]'s screen, and completes once it has gone,
/// however it was closed; or returns null, showing nothing, when the
/// example's dialog is already shown. Each example shows it its own way.
typedef _ShowDialog = Future<void>? Function(
  BuildContext context,
  _TripState trip,
);

/// A trip's screen: a button that opens the dialog, a second button that
/// stands for the rest of the screen behind it, a count of the times the
/// dialog has been closed, so that people and tests can see that a key or a
/// gesture closed it, and a line that lists the buttons pressed, so that
/// they can see which button a key reached, Edit trip behind the dialog
/// included.
class _Trip extends StatefulWidget {
  const _Trip({required this.slug, required this.show});

  final String slug;
  final _ShowDialog show;

  @override
  State<_Trip> createState() => _TripState();
}

class _TripState extends State<_Trip> {
  /// The focus node of Share trip, the button that opens the dialog.
  final FocusNode opener = FocusNode();
  int _closed = 0;
  final List<String> _pressed = [];

  /// Adds [button] to the line of buttons pressed.
  void pressed(String button) => setState(() => _pressed.add(button));

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c08-${widget.slug}-$part';

  @override
  void dispose() {
    opener.dispose();
    super.dispose();
  }

  Future<void> _show() async {
    final gone = widget.show(context, this);
    if (gone == null) return;
    await gone;
    if (mounted) setState(() => _closed++);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Ridge loop', style: Theme.of(context).textTheme.titleMedium),
        const Text('12 km, two campsites.'),
        TestId(
          id('open'),
          child: OutlinedButton(
            focusNode: opener,
            onPressed: _show,
            child: const Text('Share trip'),
          ),
        ),
        // The rest of the screen, behind the dialog while it is open: it
        // must be out of reach then, for the keyboard and for screen
        // readers.
        TestId(
          id('edit'),
          child: OutlinedButton(
            onPressed: () => pressed('Edit trip'),
            child: const Text('Edit trip'),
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

/// What every example's dialog holds: its title as a level-2 heading, its
/// message, and two buttons that close it, Cancel and Copy link. The title
/// and the message are each a node of their own (`container: true`): text
/// that is not would be merged into the dialog's own node, read as one
/// with it on Android and iOS and left out on the web (FL-701). The
/// message scrolls when large text makes the dialog taller than the
/// screen; the title stays outside the scroll view, as `AlertDialog` keeps
/// its title: on the web, with the whole content in a scroll view, opening
/// the dialog left DOM focus on the Flutter view instead of the title
/// (FL-702).
///
/// [close] closes the dialog; a route's dialog pops its route.
Widget _content(BuildContext context, _TripState trip, VoidCallback close) =>
    Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Semantics(
            container: true,
            headingLevel: 2,
            key: ValueKey<String>(trip.id('title')),
            identifier: trip.id('title'),
            child: Text(
              _title,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          Flexible(
            child: SingleChildScrollView(
              child: Semantics(
                container: true,
                key: ValueKey<String>(trip.id('message')),
                identifier: trip.id('message'),
                child: const Text(_message),
              ),
            ),
          ),
          OverflowBar(
            alignment: MainAxisAlignment.end,
            spacing: 8,
            children: [
              TestId(
                trip.id('cancel'),
                child: TextButton(
                  onPressed: () {
                    trip.pressed('Cancel');
                    close();
                  },
                  child: const Text('Cancel'),
                ),
              ),
              TestId(
                trip.id('copy'),
                child: TextButton(
                  onPressed: () {
                    trip.pressed('Copy link');
                    close();
                  },
                  child: const Text('Copy link'),
                ),
              ),
            ],
          ),
        ],
      ),
    );

/// The Material dialog of the examples shown with `showDialog`, with the
/// test identifier `c08-<slug>-dialog` on the dialog's own node and, when
/// [named], the title as its name. Both are given on one `Semantics`: a
/// `Semantics` with only the identifier, between the name and the dialog,
/// would not merge with the `Semantics` above it, and the name would be on
/// a node of its own, apart from the dialog role (measured in this
/// technique's widget test of the first version of this code).
Widget _dialog(BuildContext context, _TripState trip, {required bool named}) =>
    Semantics(
      key: ValueKey<String>(trip.id('dialog')),
      identifier: trip.id('dialog'),
      namesRoute: named ? true : null,
      label: named ? _title : null,
      child: Dialog(
        child: _content(context, trip, () => Navigator.of(context).pop()),
      ),
    );
// #endregion

// #region good-material
/// `showDialog` with a Material `Dialog`. The route makes it modal: the
/// screen behind it leaves the semantics tree, keyboard focus goes into
/// the dialog, Tab stays in it, Escape, Back and VoiceOver's escape
/// gesture close it, and focus goes back to Share trip when it closes. The
/// dialog's own node has the dialog role. Its name is its title, given
/// with `Semantics(namesRoute: true, label:)` on the dialog: no parameter
/// of a Material dialog names it on the web (FL-700).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trip(
      slug: 'good-material',
      show: (context, trip) => showDialog<void>(
        context: context,
        builder: (context) => _dialog(context, trip, named: true),
      ),
    );
  }
}
// #endregion

// #region bad-unnamed
/// `good-material` without the name: the dialog's node has the dialog
/// role and no name of its own.
class BadUnnamed extends StatelessWidget {
  const BadUnnamed({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trip(
      slug: 'bad-unnamed',
      show: (context, trip) => showDialog<void>(
        context: context,
        builder: (context) => _dialog(context, trip, named: false),
      ),
    );
  }
}
// #endregion

// #region bad-focus-left-behind
/// `good-material` shown with `requestFocus: false`: the route does not
/// take keyboard focus, which stays on Share trip, behind the dialog.
class BadFocusLeftBehind extends StatelessWidget {
  const BadFocusLeftBehind({super.key});

  @override
  Widget build(BuildContext context) {
    return _Trip(
      slug: 'bad-focus-left-behind',
      show: (context, trip) => showDialog<void>(
        context: context,
        requestFocus: false,
        builder: (context) => _dialog(context, trip, named: true),
      ),
    );
  }
}
// #endregion

// #region bad-overlay
/// The same dialog drawn in the app's overlay, with no route: an
/// `OverlayEntry` with a `ModalBarrier` behind a Material card. The barrier
/// is not dismissible: a dismissible one with no route of its own would pop
/// the screen under it on a tap. It hides the screen from screen readers
/// and from taps, but nothing else a route does is
/// there: keyboard focus stays on the screen behind, Tab reaches its
/// buttons, Escape and Back do not close it, and nothing gives it the
/// dialog role or a name.
class BadOverlay extends StatefulWidget {
  const BadOverlay({super.key});

  @override
  State<BadOverlay> createState() => _BadOverlayState();
}

class _BadOverlayState extends State<BadOverlay> {
  OverlayEntry? _entry;
  Completer<void>? _closed;

  @override
  void dispose() {
    _entry?.remove();
    _entry?.dispose();
    super.dispose();
  }

  void _close() {
    final entry = _entry;
    if (entry == null) return;
    _entry = null;
    entry.remove();
    entry.dispose();
    _closed?.complete();
  }

  Future<void>? _show(BuildContext context, _TripState trip) {
    // Focus stays on Share trip, so Enter can press it again while the
    // dialog is shown: one dialog at a time, or Cancel would close only
    // the last and leave the first in the overlay.
    if (_entry != null) return null;
    _entry = OverlayEntry(
      builder: (context) => Stack(
        children: [
          const ModalBarrier(dismissible: false, color: Colors.black54),
          Center(
            child: Padding(
              padding: const EdgeInsets.all(40),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 360),
                child: Material(
                  elevation: 6,
                  borderRadius: BorderRadius.circular(28),
                  child: _content(context, trip, _close),
                ),
              ),
            ),
          ),
        ],
      ),
    );
    Overlay.of(context).insert(_entry!);
    _closed = Completer<void>();
    return _closed!.future;
  }

  @override
  Widget build(BuildContext context) => _Trip(slug: 'bad-overlay', show: _show);
}
// #endregion
