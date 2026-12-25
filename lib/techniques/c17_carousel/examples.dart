import 'dart:async';

import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';
import '../c18_card/examples.dart' show focusRing;

// Every good example is Flutter's own widgets used through their documented
// parameters: the widgets layer's `PageView`, or Material's `CarouselView`,
// moved by two `OutlinedButton`s through the view's own controller. No slide
// moves by itself, so there is nothing to stop. What the widgets cannot do is
// in docs/flutter-limitations.md and is not built here.

// #region shared
/// The five slides: a recipe's name and one line about it.
const recipes = [
  ('Lentil soup', 'Red lentils and cumin. Ready in 30 minutes.'),
  ('Herb omelette', 'Three eggs and chives. Ready in 10 minutes.'),
  ('Bean chilli', 'Black beans and smoked paprika. Ready in 45 minutes.'),
  ('Tomato pasta', 'Cherry tomatoes and basil. Ready in 20 minutes.'),
  ('Apple crumble', 'Baked apples and oats. Ready in 50 minutes.'),
];

/// Whether the platform asks for less motion: `disableAnimations` (Android,
/// the web) or `reduceMotion` (iOS), as V09 reads them.
bool lessMotion(BuildContext context) =>
    MediaQuery.disableAnimationsOf(context) ||
    View.of(context).platformDispatcher.accessibilityFeatures.reduceMotion;

/// One slide: a group named by its recipe's name, which is its visible
/// title, in a vertical scroll view, so that large text is scrolled and not
/// cut.
class RecipeSlide extends StatelessWidget {
  const RecipeSlide({
    super.key,
    required this.slug,
    required this.slide,
    required this.onSave,
  });

  final String slug;
  final int slide;
  final ValueChanged<String> onSave;

  @override
  Widget build(BuildContext context) {
    final (name, text) = recipes[slide];
    final theme = Theme.of(context);
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      // The title's text joins the group's node and names it: it is read
      // once, off the web too, where a group's name is a text of its own.
      child: Semantics(
        container: true,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 8,
          children: [
            Text(name, style: theme.textTheme.titleLarge),
            Semantics(container: true, child: Text(text)),
            TestId(
              'c17-$slug-save',
              child: TextButton(
                style: focusRing(theme.colorScheme),
                onPressed: () => onSave(name),
                child: Text('Save', semanticsLabel: 'Save $name'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The carousel round its [view] of the slides: a group named by its visible
/// label, with Previous slide and Next slide before the slides, and which
/// slide is [shown]. [onMove] is given -1 or 1 by a button; after the last
/// slide comes the first. Without it there are no buttons.
class CarouselFrame extends StatefulWidget {
  const CarouselFrame({
    super.key,
    required this.slug,
    required this.shown,
    required this.view,
    required this.onRest,
    this.onMove,
    this.live = true,
    this.dots = false,
    this.canSave = true,
  });

  final String slug;
  final int shown;
  final Widget Function(ValueChanged<String> onSave) view;

  /// Called when the view has come to rest, after a swipe too: only then is
  /// the slide it shows read from it.
  final VoidCallback onRest;
  final ValueChanged<int>? onMove;

  /// Whether a new "Slide 2 of 5" is announced.
  final bool live;

  /// Shows dots in place of "Slide 2 of 5".
  final bool dots;

  /// Whether the slides have a Save button, and a line below says what it
  /// saved.
  final bool canSave;

  @override
  State<CarouselFrame> createState() => _CarouselFrameState();
}

class _CarouselFrameState extends State<CarouselFrame> {
  String _saved = 'none';

  Widget _button(String id, String name, int by) => TestId(
    'c17-${widget.slug}-$id',
    child: OutlinedButton(
      style: focusRing(Theme.of(context).colorScheme),
      onPressed: () => widget.onMove!(by),
      child: Text(name),
    ),
  );

  Widget _line(String id, String text, {bool live = true}) => Semantics(
    key: ValueKey<String>('c17-${widget.slug}-$id'),
    identifier: 'c17-${widget.slug}-$id',
    container: true,
    liveRegion: live,
    child: Text(text),
  );

  bool _onScrollEnd(ScrollEndNotification end) {
    // Depth 0 is the carousel; a slide's own scroll view is deeper. The
    // notice can come while the view is laid out, so it is acted on after.
    if (end.depth == 0) {
      WidgetsBinding.instance.endOfFrame.then((_) {
        if (mounted) widget.onRest();
      });
    }
    return false;
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 8,
      children: [
        Semantics(
          key: ValueKey<String>('c17-${widget.slug}-carousel'),
          identifier: 'c17-${widget.slug}-carousel',
          container: true,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 8,
            children: [
              Text(
                'Recipes of the week',
                style: Theme.of(context).textTheme.titleMedium,
              ),
              if (widget.onMove != null)
                Wrap(
                  spacing: 8,
                  children: [
                    _button('previous', 'Previous slide', -1),
                    _button('next', 'Next slide', 1),
                  ],
                ),
              if (widget.dots)
                Row(
                  children: [
                    for (var i = 0; i < recipes.length; i++)
                      TabPageSelectorIndicator(
                        backgroundColor: i == widget.shown
                            ? colors.primary
                            : Colors.transparent,
                        borderColor: colors.primary,
                        size: 12,
                      ),
                  ],
                )
              else
                _line(
                  'position',
                  'Slide ${widget.shown + 1} of ${recipes.length}',
                  live: widget.live,
                ),
              SizedBox(
                height: MediaQuery.textScalerOf(context).scale(176),
                child: NotificationListener<ScrollEndNotification>(
                  onNotification: _onScrollEnd,
                  child: widget.view((name) => setState(() => _saved = name)),
                ),
              ),
            ],
          ),
        ),
        if (widget.canSave) _line('saved', 'Saved: $_saved'),
      ],
    );
  }
}

/// A [CarouselFrame] round a `PageView` with one slide a page.
class PageCarousel extends StatefulWidget {
  const PageCarousel({
    super.key,
    required this.slug,
    this.buttons = true,
    this.dots = false,
    this.every,
  });

  final String slug;
  final bool buttons;
  final bool dots;

  /// When given, the next slide is shown each time this has passed, unless
  /// the platform asks for less motion.
  final Duration? every;

  @override
  State<PageCarousel> createState() => _PageCarouselState();
}

class _PageCarouselState extends State<PageCarousel> {
  final _controller = PageController();
  int _shown = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (widget.every case final every?) {
      _timer = Timer.periodic(every, (_) {
        if (!lessMotion(context)) _move(1);
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    _controller.dispose();
    super.dispose();
  }

  /// Shows the slide [by] slides on, and says so once, at once: "Slide 2 of
  /// 5" comes from the slide asked for and not from the view as it moves.
  /// From the last slide to the first the view jumps, so that no slide
  /// between is passed.
  void _move(int by) {
    final slide = (_shown + by) % recipes.length;
    final beside = slide == _shown + by;
    setState(() => _shown = slide);
    if (beside && !lessMotion(context)) {
      _controller.animateToPage(
        slide,
        duration: const Duration(milliseconds: 300),
        curve: Curves.ease,
      );
    } else {
      _controller.jumpToPage(slide);
    }
  }

  @override
  Widget build(BuildContext context) {
    return CarouselFrame(
      slug: widget.slug,
      shown: _shown,
      onMove: widget.buttons ? _move : null,
      live: widget.every == null || lessMotion(context),
      dots: widget.dots,
      onRest: () => setState(() => _shown = _controller.page!.round()),
      view: (onSave) => PageView(
        controller: _controller,
        children: [
          for (var i = 0; i < recipes.length; i++)
            RecipeSlide(slug: widget.slug, slide: i, onSave: onSave),
        ],
      ),
    );
  }
}
// #endregion

// #region good-widgets
/// The widgets layer's `PageView`: a page is built only while it is shown,
/// so no other slide is in the accessibility tree or the Tab order.
class GoodWidgets extends StatelessWidget {
  const GoodWidgets({super.key});

  @override
  Widget build(BuildContext context) =>
      const PageCarousel(slug: 'good-widgets');
}
// #endregion

// #region good-material
/// Material's `CarouselView`, one whole slide at a time, as its
/// documentation gives it: one weight, and snapping. `enableSplash: false`
/// takes away the ink well that would make every slide a control. It needs
/// two things that a `PageView` does not: `ExcludeFocus` round the slides
/// not shown (FL-864), and `infinite`, moved by `jumpTo`, because without
/// it the view ends too early (FL-865).
class GoodMaterial extends StatefulWidget {
  const GoodMaterial({super.key});

  @override
  State<GoodMaterial> createState() => _GoodMaterialState();
}

class _GoodMaterialState extends State<GoodMaterial> {
  final _controller = CarouselController();
  int _shown = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  /// Shows the slide [by] slides on, one whole width away, and says so once,
  /// at once. Not `animateToItem`, which in an infinite carousel only goes
  /// forward, through every slide between.
  void _move(int by) {
    setState(() => _shown = (_shown + by) % recipes.length);
    final position = _controller.position;
    _controller.jumpTo(position.pixels + by * position.viewportDimension);
  }

  @override
  Widget build(BuildContext context) {
    return CarouselFrame(
      slug: 'good-material',
      shown: _shown,
      onMove: _move,
      onRest: () => setState(() => _shown = _controller.leadingItem),
      view: (onSave) => CarouselView.weighted(
        controller: _controller,
        flexWeights: const [1],
        itemSnapping: true,
        infinite: true,
        enableSplash: false,
        backgroundColor: Theme.of(context).colorScheme.surfaceContainerHigh,
        children: [
          // The view also builds the next slide, with no width, and Tab
          // would reach its button there, out of sight (FL-864).
          for (var i = 0; i < recipes.length; i++)
            ExcludeFocus(
              excluding: i != _shown,
              child: RecipeSlide(
                slug: 'good-material',
                slide: i,
                onSave: onSave,
              ),
            ),
        ],
      ),
    );
  }
}
// #endregion

// #region bad-no-stop
class BadNoStop extends StatelessWidget {
  const BadNoStop({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: the slides change every four seconds, and nothing stops them.
    return const PageCarousel(slug: 'bad-no-stop', every: Duration(seconds: 4));
  }
}
// #endregion

// #region bad-swipe-only
class BadSwipeOnly extends StatelessWidget {
  const BadSwipeOnly({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: no buttons, and a `PageView` answers no key and no tap: only a
    // swipe changes the slide.
    return const PageCarousel(slug: 'bad-swipe-only', buttons: false);
  }
}
// #endregion

// #region bad-dots-only
class BadDotsOnly extends StatelessWidget {
  const BadDotsOnly({super.key});

  @override
  Widget build(BuildContext context) {
    // Defect: a row of `TabPageSelectorIndicator` dots, which have no
    // semantics, is all that says which slide is shown.
    return const PageCarousel(slug: 'bad-dots-only', dots: true);
  }
}
// #endregion

// #region bad-tappable-slides
class BadTappableSlides extends StatefulWidget {
  const BadTappableSlides({super.key});

  @override
  State<BadTappableSlides> createState() => _BadTappableSlidesState();
}

class _BadTappableSlidesState extends State<BadTappableSlides> {
  final _controller = CarouselController();
  int _shown = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _move(int by) {
    setState(() => _shown = (_shown + by) % recipes.length);
    final position = _controller.position;
    _controller.jumpTo(position.pixels + by * position.viewportDimension);
  }

  @override
  Widget build(BuildContext context) {
    return CarouselFrame(
      slug: 'bad-tappable-slides',
      shown: _shown,
      onMove: _move,
      canSave: false,
      onRest: () => setState(() => _shown = _controller.leadingItem),
      // Defect: `enableSplash` is left at its default, true, which lays an
      // ink well over every slide: each is offered as a control, and
      // pressing it does nothing.
      view: (_) => CarouselView.weighted(
        controller: _controller,
        flexWeights: const [1],
        itemSnapping: true,
        infinite: true,
        backgroundColor: Theme.of(context).colorScheme.surfaceContainerHigh,
        children: [
          for (final (name, text) in recipes)
            Padding(
              padding: const EdgeInsets.all(16),
              child: Text.rich(
                TextSpan(
                  text: '$name\n',
                  style: Theme.of(context).textTheme.titleLarge,
                  children: [
                    TextSpan(
                      text: text,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
// #endregion
