import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// Every example scrolls with one of Flutter's own scroll views, set through
// its documented parameters. No scroll view takes keyboard focus or has a
// parameter for it (docs/flutter-limitations.md, FL-820), so what a key can
// scroll depends on what is round the view (`primary: true`, the screen's
// main view) or inside it (a control that takes focus). A scroll view with
// text alone has neither: that is bad-text-box. Widgets that are not scroll
// views and take focus with text in them are in FL-820 too, with what each
// lacks; none is an example here.

// #region shared
/// The parts of the fictional Larkspur Ferry's terms.
const terms = [
  (
    'Booking',
    'Book at least one hour before the boat leaves, and a place is '
        'held for you and for one bicycle.',
  ),
  (
    'Boarding',
    'Boarding closes ten minutes before the boat leaves, so have '
        'your ticket ready at the gate.',
  ),
  (
    'Luggage',
    'Each person may bring two bags, and the crew will help you put '
        'larger loads in the hold.',
  ),
  (
    'Animals',
    'Dogs travel free on the open deck, and assistance animals may '
        'go anywhere on the boat.',
  ),
  (
    'Weather',
    'In high wind the boat may leave late or not at all, and we send '
        'a message as soon as we know.',
  ),
  (
    'Refunds',
    'If we cancel a crossing you get your money back, and if you '
        'cancel it you get a voucher.',
  ),
];

/// More parts, so that the terms are longer than any screen they open on.
const moreTerms = [
  (
    'Vehicles',
    'Cars wait in lane two, and engines are switched off as soon as '
        'the car is parked on the deck.',
  ),
  (
    'Food',
    'The cafe on the lower deck is open for the whole crossing, and '
        'you may bring food of your own.',
  ),
  (
    'Lost property',
    'What is found on board is kept for ninety days, and you can ask '
        'for it at the office on the pier.',
  ),
  (
    'Safety',
    'Life jackets are under every seat, and the crew show how to put '
        'one on before the boat leaves.',
  ),
  (
    'Groups',
    'Groups of ten or more pay a lower fare if we have the names of '
        'everyone by the day before.',
  ),
  (
    'Contact',
    'Write to the harbour office with any question, and you will '
        'have an answer in two working days.',
  ),
];

/// One part of the terms: its name and its text, which are one element for
/// a screen reader (`i14-<slug>-<name>`), and [button], if any.
class TermsPart extends StatelessWidget {
  const TermsPart({
    super.key,
    required this.slug,
    required this.part,
    this.button,
  });

  final String slug;
  final (String, String) part;
  final Widget? button;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final (name, body) = part;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            container: true,
            identifier: 'i14-$slug-${name.toLowerCase().split(' ').first}',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: text.titleMedium),
                Text(body, style: text.bodyLarge),
              ],
            ),
          ),
          ?button,
        ],
      ),
    );
  }
}

/// A line of the text's own colour, 3 pixels wide, round a button while it
/// has focus (V14). [side] is the button's border when it has none.
ButtonStyle ringed(ColorScheme colors, {BorderSide? side}) => ButtonStyle(
  side: WidgetStateProperty.resolveWith(
    (states) => states.contains(WidgetState.focused)
        ? BorderSide(color: colors.onSurface, width: 3)
        : side,
  ),
);

/// Gives [node] the keyboard's focus and scrolls until all of it is in view:
/// what has focus, which for a Material button is what is drawn. The empty
/// room that makes its touch target 48 pixels high on a phone can stay out.
/// By default Tab scrolls only towards the end and Shift+Tab only towards
/// the start, so focus goes out of sight in a view that was scrolled past
/// the next control (docs/flutter-limitations.md, FL-826). The end first and
/// the start second, so that a control taller than the view shows its start;
/// twice, because moving the box can push the control out of the page's view.
///
/// For `requestFocusCallback` of a [FocusTraversalGroup]'s policy: on the
/// group round the page, and on every group inside it. The page round these
/// examples is the app's own and does not have it.
void focusInView(
  FocusNode node, {
  ScrollPositionAlignmentPolicy? alignmentPolicy,
  double? alignment,
  Duration? duration,
  Curve? curve,
}) {
  node.requestFocus();
  for (final edge in const [
    ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
    ScrollPositionAlignmentPolicy.keepVisibleAtStart,
    ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
    ScrollPositionAlignmentPolicy.keepVisibleAtStart,
  ]) {
    Scrollable.ensureVisible(node.context!, alignmentPolicy: edge);
  }
}

/// The example, for a scroll view that fills a screen: one button,
/// `i14-<slug>-open`, that opens the screen [route] builds.
class OpenTerms extends StatelessWidget {
  const OpenTerms({super.key, required this.slug, required this.route});

  final String slug;
  final Route<void> Function() route;

  static const title = 'Ferry terms';

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: TestId(
        'i14-$slug-open',
        child: FilledButton(
          onPressed: () => Navigator.of(context).push(route()),
          child: const Text('Open ferry terms'),
        ),
      ),
    );
  }
}

/// A Material screen of text with a Done button under it. The text has no
/// control in it. [primary] and [controller] are the scroll view's.
class TermsScreen extends StatelessWidget {
  const TermsScreen({
    super.key,
    required this.slug,
    this.primary,
    this.controller,
  });

  final String slug;
  final bool? primary;
  final ScrollController? controller;

  @override
  Widget build(BuildContext context) {
    return Title(
      title: OpenTerms.title,
      color: Theme.of(context).colorScheme.primary,
      child: Scaffold(
        appBar: AppBar(
          title: Semantics(headingLevel: 1, child: const Text(OpenTerms.title)),
        ),
        body: SingleChildScrollView(
          primary: primary,
          controller: controller,
          child: TermsText(slug: slug),
        ),
        persistentFooterButtons: [
          TestId(
            'i14-$slug-done',
            child: FilledButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Done'),
            ),
          ),
        ],
      ),
    );
  }
}

/// All of the terms, one part under the other, in lines of 480 pixels at
/// most.
class TermsText extends StatelessWidget {
  const TermsText({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 480),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final part in [...terms, ...moreTerms])
              TermsPart(slug: slug, part: part),
          ],
        ),
      ),
    );
  }
}

/// The terms in a box on a page, a Continue button after it, and a line
/// that says which button was pressed last. With [buttons], each part ends
/// in a Save button.
class TermsBox extends StatefulWidget {
  const TermsBox({super.key, required this.slug, required this.buttons});

  final String slug;
  final bool buttons;

  @override
  State<TermsBox> createState() => _TermsBoxState();
}

class _TermsBoxState extends State<TermsBox> {
  String _last = 'none';

  Widget _save(ColorScheme colors, String name) => TestId(
    'i14-${widget.slug}-save-${name.toLowerCase()}',
    child: TextButton(
      style: ringed(colors),
      onPressed: () => setState(() => _last = 'Save $name'),
      child: Text('Save $name'),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final slug = widget.slug;
    final colors = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        Container(
          height: 240,
          foregroundDecoration: BoxDecoration(
            border: Border.all(color: colors.outline),
          ),
          // Keeps Tab going through the box's buttons in order as they
          // scroll, before it goes on to Continue (FL-422), and each in
          // view (FL-826).
          child: FocusTraversalGroup(
            policy: ReadingOrderTraversalPolicy(
              requestFocusCallback: focusInView,
            ),
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final part in terms)
                    TermsPart(
                      slug: slug,
                      part: part,
                      button: widget.buttons ? _save(colors, part.$1) : null,
                    ),
                ],
              ),
            ),
          ),
        ),
        TestId(
          'i14-$slug-continue',
          child: FilledButton(
            style: ringed(colors),
            onPressed: () => setState(() => _last = 'Continue'),
            child: const Text('Continue'),
          ),
        ),
        Semantics(
          identifier: 'i14-$slug-last',
          child: Text('Last pressed: $_last'),
        ),
      ],
    );
  }
}
// #endregion

// #region good-material
/// A screen of text in a `SingleChildScrollView(primary: true)`. The
/// screen's scroll keys (Page Down and Page Up, on the web the arrows too,
/// and Space there while no control has focus) go to its primary scroll
/// view when focus is on Back or Done, which are outside it, or nowhere yet.
/// By default a scroll view is primary on Android and iOS but not in a
/// desktop browser, so it is said here.
///
/// On iOS this works for a hardware keyboard with Full Keyboard Access off
/// (docs/flutter-limitations.md, FL-824).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  static Route<void> route() => MaterialPageRoute<void>(
    builder: (_) => const TermsScreen(slug: 'good-material', primary: true),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenTerms(slug: 'good-material', route: route);
}
// #endregion

// #region good-cupertino
/// The same screen in a `CupertinoPageScaffold`: `primary: true` works
/// there in the same way, and on iOS under the same condition (FL-824).
/// Two of Flutter's own defects come with its widgets: the bar's Back takes
/// the tap on iOS, and the keyboard's focus on Android, in an element with
/// no name (FL-303), and on the web Enter does not press Done, a
/// `CupertinoButton`; Space does (FL-002).
class GoodCupertino extends StatelessWidget {
  const GoodCupertino({super.key});

  static const _slug = 'good-cupertino';

  static Route<void> route() => CupertinoPageRoute<void>(
    builder: (context) => Title(
      title: OpenTerms.title,
      color: Theme.of(context).colorScheme.primary,
      child: CupertinoPageScaffold(
        navigationBar: CupertinoNavigationBar(
          middle: Semantics(
            namesRoute: true,
            headingLevel: 1,
            child: const Text(OpenTerms.title),
          ),
        ),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Expanded(
                child: SingleChildScrollView(
                  primary: true,
                  child: TermsText(slug: _slug),
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(8),
                child: TestId(
                  'i14-$_slug-done',
                  child: CupertinoButton.filled(
                    focusColor: CupertinoColors.label.resolveFrom(context),
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Done'),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) =>
      const OpenTerms(slug: _slug, route: route);
}
// #endregion

// #region good-controls-inside
/// A box of text on a page, with a button at the end of each part. The box
/// takes no focus, but its buttons do: Tab goes into it and scrolls it from
/// button to button, and with focus on one of them the scroll keys move the
/// box, so all of its text can be read.
class GoodControlsInside extends StatelessWidget {
  const GoodControlsInside({super.key});

  @override
  Widget build(BuildContext context) =>
      const TermsBox(slug: 'good-controls-inside', buttons: true);
}
// #endregion

// #region good-sideways-cards
/// Cards in a sideways row, each narrow enough for a 320 pixel screen.
/// Each card is a button, so Tab brings every one into view, wherever the
/// row has been scrolled to (`focusInView`). The scrollbar
/// is always shown, and one tap on its track moves the row by most of its
/// width, so no one has to swipe. `RawScrollbar`, because Material's
/// `Scrollbar` is on iOS a `CupertinoScrollbar`, which ignores a tap on its
/// track (docs/flutter-limitations.md, FL-822). The room under the cards is
/// the scrollbar's, whose touch target is 48 pixels high.
class GoodSidewaysCards extends StatefulWidget {
  const GoodSidewaysCards({super.key});

  @override
  State<GoodSidewaysCards> createState() => _GoodSidewaysCardsState();
}

class _GoodSidewaysCardsState extends State<GoodSidewaysCards> {
  static const _slug = 'good-sideways-cards';
  static const _boats = ['Alder', 'Birch', 'Cedar', 'Elm', 'Fern', 'Hazel'];

  final _controller = ScrollController();
  String _chosen = 'none';

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 16,
      children: [
        FocusTraversalGroup(
          policy: ReadingOrderTraversalPolicy(
            requestFocusCallback: focusInView,
          ),
          child: RawScrollbar(
            controller: _controller,
            thumbVisibility: true,
            trackVisibility: true,
            interactive: true,
            thickness: 16,
            thumbColor: colors.primary,
            trackColor: colors.surface,
            trackBorderColor: colors.outline,
            child: SingleChildScrollView(
              controller: _controller,
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.only(bottom: 40),
              child: Row(
                spacing: 8,
                children: [
                  for (final boat in _boats)
                    TestId(
                      'i14-$_slug-${boat.toLowerCase()}',
                      child: OutlinedButton(
                        style:
                            ringed(
                              colors,
                              side: BorderSide(color: colors.outline),
                            ).copyWith(
                              fixedSize: const WidgetStatePropertyAll(
                                Size.fromWidth(200),
                              ),
                              minimumSize: const WidgetStatePropertyAll(
                                Size(200, 96),
                              ),
                              shape: WidgetStatePropertyAll(
                                RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                            ),
                        onPressed: () => setState(() => _chosen = boat),
                        child: Text(boat),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        Semantics(
          identifier: 'i14-$_slug-chosen',
          child: Text('Chosen boat: $_chosen'),
        ),
      ],
    );
  }
}
// #endregion

// #region bad-text-box
/// Defect: nothing in the box takes focus. It is good-controls-inside
/// without the buttons: Tab goes past the box to Continue, and no key
/// scrolls it, so someone with a keyboard reads its first lines and no
/// more. A `SingleChildScrollView` takes no focus and has no parameter for
/// it (docs/flutter-limitations.md, FL-820). The fix on every platform is
/// controls that belong in the box, or a screen of its own for the text. On
/// Android and iOS, not on the web, plain text can also be a read-only
/// `TextField` with `maxLines`.
class BadTextBox extends StatelessWidget {
  const BadTextBox({super.key});

  @override
  Widget build(BuildContext context) =>
      const TermsBox(slug: 'bad-text-box', buttons: false);
}
// #endregion

// #region bad-own-controller
/// Defect: the scroll view is not the screen's primary one. It is
/// good-material with a `controller` of its own instead of
/// `primary: true`, so the scroll keys do nothing on a screen of text.
class BadOwnController extends StatelessWidget {
  const BadOwnController({super.key});

  static Route<void> route() =>
      MaterialPageRoute<void>(builder: (_) => const _OwnControllerScreen());

  @override
  Widget build(BuildContext context) =>
      const OpenTerms(slug: 'bad-own-controller', route: route);
}

class _OwnControllerScreen extends StatefulWidget {
  const _OwnControllerScreen();

  @override
  State<_OwnControllerScreen> createState() => _OwnControllerScreenState();
}

class _OwnControllerScreenState extends State<_OwnControllerScreen> {
  final _controller = ScrollController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      TermsScreen(slug: 'bad-own-controller', controller: _controller);
}
// #endregion
