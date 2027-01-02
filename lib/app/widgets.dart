import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../catalog/technique.dart';

const appName = 'Flutter A11Y Techniques';

/// Where relative links in bundled docs point.
const repoBlobUrl =
    'https://github.com/coryj627/flutter-a11y-techniques/blob/main/';

/// Gives [node] the keyboard's focus as Flutter's default callback does, then,
/// on a [PageScaffold], scrolls until it is in view. The default scrolls only
/// towards the end for Tab and only towards the start for Shift+Tab, so on a
/// page scrolled away from focus the next control gets focus out of sight.
///
/// The start last, so that a control taller than the view shows its start.
/// The pair twice, because a box on the page scrolls before the page does, and
/// can push the control past the end of the page's view.
///
/// For the group in the page's body and the one round the app's Navigator. A
/// press of Tab goes by the group nearest to focus, so in a group of an
/// example's own it does what Flutter does by default. That is wanted: the
/// example shows what Flutter does with its group.
///
/// Like the default, it also scrolls a view whose physics keep people from
/// scrolling it, such as [NeverScrollableScrollPhysics].
void focusInView(
  FocusNode node, {
  ScrollPositionAlignmentPolicy? alignmentPolicy,
  double? alignment,
  Duration? duration,
  Curve? curve,
}) {
  FocusTraversalPolicy.defaultTraversalRequestFocusCallback(
    node,
    alignmentPolicy: alignmentPolicy,
    alignment: alignment,
    duration: duration,
    curve: curve,
  );
  // The group round the Navigator also holds the dialogs, sheets and pages
  // that examples open themselves. Those keep Flutter's default: an example
  // shows what its widgets do by themselves.
  if (node.context!.findAncestorWidgetOfExactType<PageScaffold>() == null) {
    return;
  }
  // A tab's panel or a slide that is on its way must not be pulled back, so
  // while one moves this stops at the default. The page's own view, the
  // outermost, may move: Page Down animates it.
  var view = Scrollable.maybeOf(node.context!);
  while (view != null) {
    final outer = Scrollable.maybeOf(view.context);
    if (outer != null && view.position.isScrollingNotifier.value) {
      return;
    }
    view = outer;
  }
  for (final edge in const [
    ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
    ScrollPositionAlignmentPolicy.keepVisibleAtStart,
    ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
    ScrollPositionAlignmentPolicy.keepVisibleAtStart,
  ]) {
    Scrollable.ensureVisible(
      node.context!,
      alignmentPolicy: edge,
      duration: duration ?? Duration.zero,
      curve: curve ?? Curves.ease,
    );
  }
}

/// A screen with a title that is exposed as the page title (WCAG 2.4.2) and
/// a scrolling body that reflows within a readable width.
class PageScaffold extends StatelessWidget {
  const PageScaffold({
    super.key,
    required this.title,
    required this.children,
    this.actions,
    this.primary = true,
  });

  final String title;
  final List<Widget> children;
  final List<Widget>? actions;

  /// The body's `SingleChildScrollView.primary`. True makes the body the
  /// route's primary scroll view, so that the scroll keys (Page Down and the
  /// like) move the page also with focus on Back or on nothing, as when it
  /// has just opened. That is Flutter's default on Android and iOS only, not
  /// in a desktop browser:
  /// https://api.flutter.dev/flutter/widgets/ScrollView/primary.html
  ///
  /// [ExampleScreen] passes null, Flutter's default. On the web a primary
  /// scroll view takes the scroll keys from a control that has the browser's
  /// focus and none of Flutter's, such as a `CupertinoSlider`
  /// (docs/flutter-limitations.md, FL-890), and an example shows what its
  /// control does by default.
  final bool? primary;

  @override
  Widget build(BuildContext context) {
    return Title(
      title: title == appName ? appName : '$title - $appName',
      color: Theme.of(context).colorScheme.primary,
      child: Scaffold(
        appBar: AppBar(
          // The screen title is the page's level 1 heading. AppBar marks its
          // title as a header with no level, which is level 2 on web and not
          // a heading for VoiceOver on iOS (docs/flutter-limitations.md,
          // FL-003 and FL-004), so the level is stated here.
          title: Semantics(headingLevel: 1, child: Text(title)),
          actions: actions,
        ),
        body: SafeArea(
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 720),
              // Not a ListView: a lazy list only builds, and only exposes to
              // assistive technology, what is near the viewport, so headings
              // and links further down would be missing from a screen
              // reader's lists (docs/flutter-limitations.md, FL-011).
              //
              // The group keeps the app bar's controls out of the body's
              // focus order. The default order goes by position on the
              // screen, and controls scrolled away above the view count as
              // higher than the app bar, so without it Back comes between
              // them (docs/flutter-limitations.md, FL-422). A group is
              // placed by its own rectangle, which is the view's.
              child: FocusTraversalGroup(
                policy: ReadingOrderTraversalPolicy(
                  requestFocusCallback: focusInView,
                ),
                child: SingleChildScrollView(
                  primary: primary,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: children,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A section heading, exposed to assistive technology as a heading.
class SectionHeading extends StatelessWidget {
  const SectionHeading(this.text, {super.key, this.level = 2});

  final String text;

  /// Heading level, 2 to 6. The screen title is the level above.
  final int level;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
      // headingLevel, not only header: see docs/flutter-limitations.md,
      // FL-003 and FL-004.
      child: Semantics(
        header: true,
        headingLevel: level,
        child: Text(
          text,
          style: level <= 2 ? theme.titleLarge : theme.titleMedium,
        ),
      ),
    );
  }
}

class BodyText extends StatelessWidget {
  const BodyText(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: Text(text, style: Theme.of(context).textTheme.bodyLarge),
    );
  }
}

/// The custom-solution label on a good example's own screen: the whole
/// label, then the example's [reason]. Real text in the reading order,
/// one element for assistive technology, drawn in the page's text colour in
/// a box with an outline so that it stands apart from the lines around it.
class CustomSolutionNote extends StatelessWidget {
  const CustomSolutionNote({super.key, required this.reason});

  /// What is hand-built in the example, and why
  /// (`TechniqueExample.customSolution`).
  final String reason;

  /// The note's text, as it is read: the label, then the reason.
  static String textFor(String reason) =>
      '${CustomSolution.label} Why it is flagged: $reason';

  @override
  Widget build(BuildContext context) => _LabelNote(
    first: CustomSolution.firstSentence,
    rest: textFor(reason).substring(CustomSolution.firstSentence.length),
  );
}

/// The workaround label on a workaround's own screen: the whole label, then
/// the [gap] it fills. Read and drawn as [CustomSolutionNote] is.
class WorkaroundNote extends StatelessWidget {
  const WorkaroundNote({super.key, required this.gap});

  /// What Flutter has not added yet (`TechniqueExample.gap`).
  final String gap;

  /// The note's text, as it is read: the label, then the gap.
  static String textFor(String gap) => '${Workaround.label} The gap: $gap';

  @override
  Widget build(BuildContext context) => _LabelNote(
    first: Workaround.firstSentence,
    rest: textFor(gap).substring(Workaround.firstSentence.length),
  );
}

/// A label in a box: its [first] sentence in bold, then the [rest].
class _LabelNote extends StatelessWidget {
  const _LabelNote({required this.first, required this.rest});

  final String first;
  final String rest;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colors = theme.colorScheme;
    // bodyMedium and little padding: the note comes before the example, so
    // every line of it moves the example down the screen.
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
      child: DecoratedBox(
        decoration: BoxDecoration(
          border: Border.all(color: colors.outline),
          borderRadius: BorderRadius.circular(4),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          // One Text, so that the note is one element: the bold part is a
          // span of it, not a node of its own.
          child: Text.rich(
            TextSpan(
              style: theme.textTheme.bodyMedium?.copyWith(
                color: colors.onSurface,
              ),
              children: [
                TextSpan(
                  text: first,
                  style: const TextStyle(fontWeight: FontWeight.bold),
                ),
                TextSpan(text: rest),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The live example itself. Where it cannot run (a workaround on Android or
/// iOS, where `HtmlElementView` throws) the page says so in its place, and
/// the example's builder is not called.
class ExampleBody extends StatelessWidget {
  const ExampleBody({super.key, required this.example, required this.platform});

  final TechniqueExample example;
  final AppPlatform? platform;

  @override
  Widget build(BuildContext context) => example.runsOn(platform)
      ? Padding(
          padding: const EdgeInsets.all(16),
          child: Builder(builder: example.builder),
        )
      : const BodyText(Workaround.notOnThisPlatform);
}

/// A link to an external resource, exposed with the link role.
class ExternalLink extends StatelessWidget {
  const ExternalLink({super.key, required this.title, required this.uri});

  final String title;
  final Uri uri;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final link = Semantics(
      link: true,
      linkUrl: uri,
      child: InkWell(
        // Off the web, a tap opens the link in the browser app. On web the
        // browser follows the link itself (see below), so a tap does nothing.
        onTap: kIsWeb
            ? () {}
            : () => launchUrl(uri, mode: LaunchMode.externalApplication),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: theme.textTheme.bodyLarge?.copyWith(
                      color: theme.colorScheme.primary,
                      decoration: TextDecoration.underline,
                      decorationColor: theme.colorScheme.primary,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ExcludeSemantics(
                  child: Icon(
                    // "Opens elsewhere" on mobile; on web the link opens in
                    // the same tab, so the new-window icon would mislead.
                    kIsWeb ? Icons.arrow_outward : Icons.open_in_new,
                    size: 20,
                    color: theme.colorScheme.primary,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (!kIsWeb) return link;

    // On web `linkUrl` makes this a real <a href>. A click, including a
    // Ctrl- or Command-click and a click made by assistive technology,
    // reaches that anchor, and the browser follows it the way it follows any
    // link. Navigating from the tap as well would send one click to two
    // places. A key press never reaches the anchor, because Flutter handles
    // keys itself, so Enter is the one activation the app has to carry out,
    // and it opens the link in this tab as a native link would. Space is
    // left alone: it does not activate a native link either.
    // See docs/flutter-limitations.md, FL-013.
    return Shortcuts(
      shortcuts: const {
        SingleActivator(LogicalKeyboardKey.enter): _FollowLinkIntent(),
        SingleActivator(LogicalKeyboardKey.numpadEnter): _FollowLinkIntent(),
      },
      child: Actions(
        actions: {
          _FollowLinkIntent: CallbackAction<_FollowLinkIntent>(
            onInvoke: (_) => launchUrl(uri, webOnlyWindowName: '_self'),
          ),
        },
        child: link,
      ),
    );
  }
}

class _FollowLinkIntent extends Intent {
  const _FollowLinkIntent();
}

/// The key log, for UI tests only: the last key that reached the app, and
/// how many keys pressed with Shift held and how many Escapes have, as one
/// line of text, "Last key: Escape, Shifted: 0, Escapes: 1", identified
/// `key-log`. The app shows it ([KeyLogHost]) only
/// once an example is opened with the test-only flag `?keylog=1`
/// (`ExampleRoute.keyLog`), so no normal run or screen reader walk has it.
///
/// It lets a test tell a key that did not arrive from one the example
/// ignored. XCUITest sends Escape as Command+period, which before iOS 27
/// does not arrive as Escape every time (I08): after sending it, a test
/// reads the count of Escapes, and judges what the example did only once
/// it has gone up. A key sent with Shift can lose it in the same way; the
/// count of shifted keys shows whether one arrived
/// (docs/evidence/probes/ios-modifiers/README.md). The log reads every key down from [HardwareKeyboard]
/// and handles none, so the keys still go where they would.
class KeyLog extends StatefulWidget {
  const KeyLog({super.key});

  @override
  State<KeyLog> createState() => _KeyLogState();
}

class _KeyLogState extends State<KeyLog> {
  String _last = 'none';
  int _escapes = 0;
  int _shifted = 0;

  static final _shiftKeys = {
    LogicalKeyboardKey.shift,
    LogicalKeyboardKey.shiftLeft,
    LogicalKeyboardKey.shiftRight,
  };

  /// The key's label, or for a key whose label is blank, as Space's is, a
  /// name (debugName is null outside debug builds).
  static String _name(LogicalKeyboardKey key) {
    if (key == LogicalKeyboardKey.space) return 'Space';
    final label = key.keyLabel.trim();
    return label.isEmpty
        ? 'key 0x${key.keyId.toRadixString(16)}'
        : key.keyLabel;
  }

  bool _onKey(KeyEvent event) {
    if (event is KeyDownEvent) {
      setState(() {
        _last = _name(event.logicalKey);
        if (event.logicalKey == LogicalKeyboardKey.escape) _escapes++;
        if (HardwareKeyboard.instance.isShiftPressed &&
            !_shiftKeys.contains(event.logicalKey)) {
          _shifted++;
        }
      });
    }
    return false;
  }

  @override
  void initState() {
    super.initState();
    HardwareKeyboard.instance.addHandler(_onKey);
  }

  @override
  void dispose() {
    HardwareKeyboard.instance.removeHandler(_onKey);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      identifier: 'key-log',
      child: Text('Last key: $_last, Shifted: $_shifted, Escapes: $_escapes'),
    );
  }
}

/// Puts [child], the app's Navigator, under the [KeyLog] while [shown] is
/// true: the log at the bottom of the screen, above every route, so that a
/// modal route, which takes the page under it out of the accessibility
/// tree, leaves the log in it. While [shown] is false it adds nothing that
/// paints or that assistive technology sees.
class KeyLogHost extends StatelessWidget {
  const KeyLogHost({super.key, required this.shown, required this.child});

  final ValueListenable<bool> shown;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    // Expand: the Navigator gets the whole screen, as without the host.
    return Stack(
      fit: StackFit.expand,
      children: [
        child,
        ValueListenableBuilder<bool>(
          valueListenable: shown,
          builder: (context, on, _) => on
              ? const Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: Material(
                    child: SafeArea(
                      top: false,
                      child: Padding(
                        padding: EdgeInsets.all(8),
                        child: KeyLog(),
                      ),
                    ),
                  ),
                )
              : const SizedBox.shrink(),
        ),
      ],
    );
  }
}
