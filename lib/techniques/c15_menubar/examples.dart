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
// Each example is a button that opens the plan on a page of its own, because
// the key that opens the bar is the page's: what listens for it is round the
// page's whole `Scaffold`, its Back button included.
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

/// The example: a button, `c15-<slug>-open`, that opens [page].
class _OpenPlan extends StatelessWidget {
  const _OpenPlan({required this.slug, required this.page});

  final String slug;
  final Widget page;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: TestId(
      'c15-$slug-open',
      child: FilledButton(
        style: _focusLine(context),
        onPressed: () =>
            Navigator.of(context)
                .push(MaterialPageRoute<void>(builder: (_) => page)),
        child: const Text('Open the garden plan'),
      ),
    ),
  );
}

/// The page, a plan of a garden: a menu bar named "Plan menus", a line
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
    const title = 'Garden plan';
    return Title(
      title: title,
      color: Theme.of(context).colorScheme.primary,
      child: Scaffold(
        appBar: AppBar(
          leading: IconButtonTheme(
            data: IconButtonThemeData(style: _focusLine(context)),
            child: const BackButton(),
          ),
          title: Semantics(headingLevel: 1, child: const Text(title)),
        ),
        body: SafeArea(
          // Keeps the app bar's Back out of the body's focus order once the
          // body has scrolled (FL-422).
          child: FocusTraversalGroup(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 8,
                children: [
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
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Puts keyboard focus inside [child], a whole page, as the page opens, and
/// keeps it there when no control has it. Keys that are listened for round
/// this widget then work from the start: without it the page's route has
/// focus until the first Tab, and the route is outside the page's widgets.
class _FocusInPage extends StatefulWidget {
  const _FocusInPage({required this.child});

  final Widget child;

  @override
  State<_FocusInPage> createState() => _FocusInPageState();
}

class _FocusInPageState extends State<_FocusInPage> {
  final _PageScopeNode _page = _PageScopeNode();

  @override
  void dispose() {
    _page.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      FocusScope(node: _page, autofocus: true, child: widget.child);
}

/// After the last control Tab, and an arrow key, do what they do on a page
/// without this scope: what the page's route says. On the web Tab goes out to
/// the browser. A scope has edges of its own, and by itself it would take
/// Tab round and hold a keyboard user in the page. The route can change what
/// it says and tells nobody, so it is asked each time.
class _PageScopeNode extends FocusScopeNode {
  @override
  TraversalEdgeBehavior get traversalEdgeBehavior =>
      enclosingScope?.traversalEdgeBehavior ?? super.traversalEdgeBehavior;

  @override
  TraversalEdgeBehavior get directionalTraversalEdgeBehavior =>
      enclosingScope?.directionalTraversalEdgeBehavior ??
      super.directionalTraversalEdgeBehavior;
}
// #endregion

// #region good-shortcut
/// A menu bar that F10 opens. The bar's buttons take no keyboard focus
/// while it is closed, so Tab goes past it; a key of the app's own has to
/// open it. F10 opens the first menu with its `SubmenuButton`'s
/// `controller`. That puts keyboard focus on File, and from there the arrow
/// keys reach every item. F10 again, or Escape, closes the menus and puts
/// focus back where it was. A line of text says which key it is.
///
/// `CallbackShortcuts` hears a key while keyboard focus is inside it. So it
/// is round the whole page: F10 works wherever focus is on the page, and a
/// dialog or another page over it, which has focus of its own, does not
/// open the menus behind it.
class GoodShortcut extends StatelessWidget {
  const GoodShortcut({super.key});

  @override
  Widget build(BuildContext context) => const _OpenPlan(
    slug: 'good-shortcut',
    page: _F10Plan(slug: 'good-shortcut', label: _plain),
  );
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

  @override
  Widget build(BuildContext context) => CallbackShortcuts(
    bindings: {
      // Without `includeRepeats: false` a key that is held opens and closes
      // the menus in turn. The line after it takes those repeats and does
      // nothing: in a browser they would go to the browser, which has an F10
      // of its own.
      const SingleActivator(
        LogicalKeyboardKey.f10,
        includeRepeats: false,
      ): () =>
          _bar.isOpen ? _bar.close() : _file.open(),
      const SingleActivator(LogicalKeyboardKey.f10): () {},
    },
    child: _FocusInPage(
      child: _Plan(
        slug: widget.slug,
        label: widget.label,
        hint: 'Press F10 to open the menus.',
        bar: _bar,
        file: _file,
      ),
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
///
/// The labels give their letters to the nearest `ShortcutRegistrar`. The
/// one that every app has is round all its pages, and with it alone Alt and
/// F opens these menus from behind a dialog (FL-953). One of the page's own
/// keeps the letters to the page.
class GoodAccelerators extends StatelessWidget {
  const GoodAccelerators({super.key});

  @override
  Widget build(BuildContext context) => const _OpenPlan(
    slug: 'good-accelerators',
    page: ShortcutRegistrar(
      child: _F10Plan(
        slug: 'good-accelerators',
        label: MenuAcceleratorLabel.new,
      ),
    ),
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
  Widget build(BuildContext context) => const _OpenPlan(
    slug: 'bad-no-shortcut',
    page: _Plan(slug: 'bad-no-shortcut', label: _plain),
  );
}
// #endregion

// #region bad-accelerators-only
/// `MenuAcceleratorLabel`s and no other key. Alt and F opens File on
/// Windows and Linux; in an Android app, and on an iPhone, an iPad and a Mac,
/// in an app or in a browser, nothing does.
class BadAcceleratorsOnly extends StatelessWidget {
  const BadAcceleratorsOnly({super.key});

  @override
  Widget build(BuildContext context) => const _OpenPlan(
    slug: 'bad-accelerators-only',
    page: ShortcutRegistrar(
      child: _FocusInPage(
        child: _Plan(
          slug: 'bad-accelerators-only',
          label: MenuAcceleratorLabel.new,
        ),
      ),
    ),
  );
}
// #endregion
