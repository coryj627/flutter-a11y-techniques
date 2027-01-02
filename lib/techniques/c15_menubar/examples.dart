import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../catalog/test_id.dart';

// Every example is Flutter's own `MenuBar` with `SubmenuButton`s and item
// buttons, through their documented parameters. What the bar lacks is in
// docs/flutter-limitations.md and is not built here: no role of a menu bar,
// a menu or a menu item (FL-023, FL-776), nothing that says a button opens
// a menu (FL-775), no Tab stop while the bar is closed (FL-945), and Back,
// which leaves the screen with a menu open (FL-481). The probe that chose
// these examples is in docs/evidence/probes/c15.
//
// The bar holds menus only. A `MenuItemButton` in the bar itself loses
// keyboard focus and closes the bar when an arrow key goes to it (FL-946).

// #region shared
/// What a menu example shows for a label: [label] has an ampersand before
/// the letter that works with Alt, as `MenuAcceleratorLabel` takes it.
typedef _LabelBuilder = Widget Function(String label);

/// A line in the text colour round a button or an item that has keyboard
/// focus. Their own focus tint is under 3:1 (FL-430).
ButtonStyle _focusLine(BuildContext context) {
  final color = Theme.of(context).colorScheme.onSurface;
  return ButtonStyle(
    side: WidgetStateProperty.resolveWith(
      (states) => states.contains(WidgetState.focused)
          ? BorderSide(color: color, width: 2)
          : null,
    ),
  );
}

/// The label without its ampersand, as plain text.
Widget _plain(String label) =>
    Text(MenuAcceleratorLabel.stripAcceleratorMarkers(label));

/// A plan of a garden: its title, a menu bar named "Plan menus", a line
/// that says what was last chosen ("Last command: none"), so that people
/// and tests can see what a key reached, and a button, Share, for the rest
/// of the screen. [hint] is a line of text before the bar that says which
/// key opens it. [bar] and [file] are the controllers of the bar and of its
/// first menu.
class _Plan extends StatefulWidget {
  const _Plan({
    required this.slug,
    required this.label,
    this.hint,
    this.bar,
    this.file,
  });

  final String slug;
  final _LabelBuilder label;
  final String? hint;
  final MenuController? bar;
  final MenuController? file;

  @override
  State<_Plan> createState() => _PlanState();
}

class _PlanState extends State<_Plan> {
  String _last = 'none';
  bool _grid = false;
  String _size = 'Small';

  /// The test identifier of the part [part] of this example.
  String id(String part) => 'c15-${widget.slug}-$part';

  void _choose(String command) => setState(() => _last = command);

  /// A menu of the bar, or a menu in a menu. Its identifier is on the label,
  /// inside the button: `TestId`, a `MergeSemantics` with a `Semantics` in
  /// it, round a `SubmenuButton` takes its open menu away from TalkBack
  /// (FL-669).
  Widget _menu(
    String part,
    String label,
    List<Widget> items, {
    MenuController? controller,
  }) => SubmenuButton(
    controller: controller,
    menuChildren: items,
    child: Semantics(
      key: ValueKey<String>(id(part)),
      identifier: id(part),
      child: widget.label(label),
    ),
  );

  /// An item that chooses [command], or is disabled when it is null.
  Widget _item(String part, String label, String? command) => TestId(
    id(part),
    child: MenuItemButton(
      onPressed: command == null ? null : () => _choose(command),
      child: widget.label(label),
    ),
  );

  Widget _sizeItem(String part, String label, String size) => TestId(
    id(part),
    child: RadioMenuButton<String>(
      value: size,
      groupValue: _size,
      onChanged: (_) {
        _size = size;
        _choose(size);
      },
      child: widget.label(label),
    ),
  );

  Widget _menuBar() => MenuBar(
    controller: widget.bar,
    children: [
      _menu('file', '&File', controller: widget.file, [
        _item('new', '&New', 'New'),
        _menu('export', '&Export', [
          _item('pdf', '&PDF', 'PDF'),
          _item('text', 'Plain &text', 'Plain text'),
        ]),
        _item('print', 'P&rint', 'Print'),
        _item('close', '&Close', null),
      ]),
      _menu('view', '&View', [
        TestId(
          id('grid'),
          child: CheckboxMenuButton(
            value: _grid,
            onChanged: (on) {
              _grid = on!;
              _choose(on ? 'Grid on' : 'Grid off');
            },
            child: widget.label('&Grid'),
          ),
        ),
        _sizeItem('small', '&Small', 'Small'),
        _sizeItem('large', '&Large', 'Large'),
      ]),
    ],
  );

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        Text('Garden plan', style: Theme.of(context).textTheme.titleMedium),
        if (widget.hint case final hint?)
          Semantics(identifier: id('hint'), child: Text(hint)),
        Semantics(
          key: ValueKey<String>(id('bar')),
          identifier: id('bar'),
          container: true,
          explicitChildNodes: true,
          label: 'Plan menus',
          child: MenuButtonTheme(
            data: MenuButtonThemeData(style: _focusLine(context)),
            child: _menuBar(),
          ),
        ),
        Semantics(
          key: ValueKey<String>(id('status')),
          identifier: id('status'),
          child: Text('Last command: $_last'),
        ),
        TestId(
          id('next'),
          child: TextButton(
            style: _focusLine(context),
            onPressed: () {},
            child: const Text('Share'),
          ),
        ),
      ],
    );
  }
}
// #endregion

// #region good-shortcut
/// A menu bar that F10 opens. The bar's buttons take no keyboard focus
/// while it is closed, so Tab goes past it; a key of the app's own has to
/// open it. F10 is registered with the app's `ShortcutRegistry`, which the
/// `MenuBar` documentation names for a menu's shortcuts, and opens the
/// first menu with its `SubmenuButton`'s `controller`. That puts keyboard
/// focus on File, and from there the arrow keys reach every item. F10
/// again, or Escape, closes the menus and puts focus back where it was. A
/// line of text says which key it is.
class GoodShortcut extends StatelessWidget {
  const GoodShortcut({super.key});

  @override
  Widget build(BuildContext context) =>
      const _F10Plan(slug: 'good-shortcut', label: _plain);
}

class _F10Plan extends StatefulWidget {
  const _F10Plan({required this.slug, required this.label});

  final String slug;
  final _LabelBuilder label;

  @override
  State<_F10Plan> createState() => _F10PlanState();
}

class _F10PlanState extends State<_F10Plan> {
  final MenuController _bar = MenuController();
  final MenuController _file = MenuController();
  ShortcutRegistryEntry? _shortcut;

  void _letGo() {
    _shortcut?.dispose();
    _shortcut = null;
  }

  /// Registers F10 while this screen is the one on top. A shortcut in the
  /// registry is the whole app's, and would open the menus behind a dialog
  /// or another screen and take keyboard focus there. The registry takes a
  /// key only once, so this waits for the end of the frame, when a screen
  /// that had it before has let go of it.
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _letGo();
    if (!(ModalRoute.isCurrentOf(context) ?? true)) return;
    final registry = ShortcutRegistry.of(context);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _shortcut != null) return;
      if (!(ModalRoute.of(context)?.isCurrent ?? true)) return;
      _shortcut = registry.addAll({
        const SingleActivator(LogicalKeyboardKey.f10): VoidCallbackIntent(
          () => _bar.isOpen ? _bar.close() : _file.open(),
        ),
      });
    });
  }

  @override
  void dispose() {
    _letGo();
    super.dispose();
  }

  /// The `PopScope` lets go of F10 as soon as the screen is popped, and not
  /// when it has moved out of sight, so that the screen under it can have it.
  @override
  Widget build(BuildContext context) => PopScope<Object?>(
    onPopInvokedWithResult: (didPop, _) {
      if (didPop) _letGo();
    },
    child: _Plan(
      slug: widget.slug,
      label: widget.label,
      hint: 'Press F10 to open the menus.',
      bar: _bar,
      file: _file,
    ),
  );
}
// #endregion

// #region good-accelerators
/// The same bar with `MenuAcceleratorLabel`s: on Windows and Linux, and on
/// the web there, Alt and F opens File, Alt and V opens View, and with a
/// menu open Alt and a letter chooses an item. The letters are underlined
/// while Alt is held. On iOS and macOS Flutter turns accelerators off, and
/// on Android the letter never matches (FL-952), so F10 is still needed
/// (`bad-accelerators-only`).
class GoodAccelerators extends StatelessWidget {
  const GoodAccelerators({super.key});

  @override
  Widget build(BuildContext context) => const _F10Plan(
    slug: 'good-accelerators',
    label: MenuAcceleratorLabel.new,
  );
}
// #endregion

// #region bad-no-shortcut
/// The bar as `MenuBar` makes it by default, with no key of the app's own:
/// Tab goes past it and no key opens it. A mouse, a finger and a screen
/// reader can still open the menus.
class BadNoShortcut extends StatelessWidget {
  const BadNoShortcut({super.key});

  @override
  Widget build(BuildContext context) =>
      const _Plan(slug: 'bad-no-shortcut', label: _plain);
}
// #endregion

// #region bad-accelerators-only
/// `MenuAcceleratorLabel`s and no other key. Alt and F opens File on
/// Windows and Linux; in an Android app, and on an iPhone, an iPad and a Mac,
/// in an app or in a browser, nothing does.
class BadAcceleratorsOnly extends StatelessWidget {
  const BadAcceleratorsOnly({super.key});

  @override
  Widget build(BuildContext context) => const _Plan(
    slug: 'bad-accelerators-only',
    label: MenuAcceleratorLabel.new,
  );
}
// #endregion
