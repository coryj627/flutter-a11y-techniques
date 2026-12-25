import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../catalog/test_id.dart';

// #region shared
/// One section of a made-up project, Fern: the tab's name and icon, and its
/// panel's heading, two texts and button.
class Section {
  const Section(this.id, this.name, this.icon, this.texts, this.action);

  final String id;
  final String name;
  final IconData icon;
  final (String heading, String first, String second) texts;
  final String action;
}

const overview = Section('overview', 'Overview', Icons.info_outline, (
  'About Fern',
  'A shared garden diary.',
  'Next meeting: 14 May.',
), 'Follow Fern');
const activity = Section('activity', 'Activity', Icons.history, (
  'This week',
  'Two beds were planted.',
  'One tap was mended.',
), 'Add a note');
const files = Section('files', 'Files', Icons.folder_outlined, (
  'Shared files',
  'Garden plan, 2 pages.',
  'Seed list, 1 page.',
), 'Upload a file');
const messages = Section('messages', 'Messages', Icons.mail_outline, (
  'New messages',
  'Three are not read yet.',
  'The newest is from Robin.',
), 'Write a message');
const people = Section('people', 'People', Icons.group_outlined, (
  'Members',
  'Six people garden here.',
  'Robin keeps the keys.',
), 'Invite someone');

/// Lays out one example around one [TabController]: what [builder] makes of
/// it, then a line that names the open section ("Showing: Overview") and a
/// count of the panel's button, so that people and tests can see what a tap
/// or a key did.
class TabsDemo extends StatefulWidget {
  const TabsDemo({
    super.key,
    required this.slug,
    required this.builder,
    this.sections = const [overview, activity, files],
  });

  final String slug;
  final List<Section> sections;
  final Widget Function(TabController controller, VoidCallback activate)
  builder;

  @override
  State<TabsDemo> createState() => _TabsDemoState();
}

class _TabsDemoState extends State<TabsDemo>
    with SingleTickerProviderStateMixin {
  late final _controller = TabController(
    length: widget.sections.length,
    vsync: this,
  )..addListener(() => setState(() {}));
  int _activations = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Widget _line(String part, String text) => Semantics(
    key: ValueKey<String>('c07-${widget.slug}-$part'),
    identifier: 'c07-${widget.slug}-$part',
    child: Text(text),
  );

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 8,
    children: [
      widget.builder(_controller, () => setState(() => _activations++)),
      _line('showing', 'Showing: ${widget.sections[_controller.index].name}'),
      _line('count', 'Activations: $_activations'),
    ],
  );
}

/// The visible label, "Project Fern", and the tabs in one
/// `Semantics(container: true)`, which the label's text names. The tab list
/// inside it has no name: `TabBar` has no parameter for one (FL-851).
Widget labelled(Widget tabs) => Semantics(
  container: true,
  child: Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [const Text('Project Fern'), tabs],
  ),
);

/// A panel's content: a heading, two texts and a button.
class PanelContent extends StatelessWidget {
  const PanelContent(this.slug, this.section, this.activate, {super.key});

  final String slug;
  final Section section;
  final VoidCallback activate;

  @override
  Widget build(BuildContext context) {
    final (heading, first, second) = section.texts;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          headingLevel: 3,
          child: Text(heading, style: Theme.of(context).textTheme.titleMedium),
        ),
        Text(first),
        Text(second),
        TestId(
          'c07-$slug-action',
          child: TextButton(onPressed: activate, child: Text(section.action)),
        ),
      ],
    );
  }
}

/// A panel named by its tab, each part of its content a node of its own:
/// `Semantics(label:, explicitChildNodes: true)`. In a `TabBarView` the name
/// lands on the tab panel's node. It scrolls when large text does not fit.
Widget namedPanel(String slug, Section section, VoidCallback activate) =>
    Semantics(
      label: section.name,
      explicitChildNodes: true,
      child: SingleChildScrollView(
        child: PanelContent(slug, section, activate),
      ),
    );

/// A `TabBarView` needs a height; this one grows with the text.
class PanelBox extends StatelessWidget {
  const PanelBox({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    // By how much the body text, 14, grows: Android scales large sizes less.
    final scaler = MediaQuery.textScalerOf(context);
    return SizedBox(height: 140 * scaler.scale(14) / 14 + 40, child: child);
  }
}
// #endregion

// #region good-material
/// Material's `TabBar` and `TabBarView`. Each page is in
/// `Semantics(label: <the tab's name>, explicitChildNodes: true)`, so the
/// panel is named by its tab and its heading, texts and button stay apart.
/// `isScrollable` keeps every tab as wide as its text: three fixed tabs cut
/// theirs off at 200% text on a small phone. On the web each tab has the tab
/// role; on Android and iOS nothing has (FL-850). Each tab is a Tab stop of
/// its own (FL-852).
class GoodMaterial extends StatelessWidget {
  const GoodMaterial({super.key});

  static const _slug = 'good-material';
  static const _sections = [overview, activity, files];

  @override
  Widget build(BuildContext context) => TabsDemo(
    slug: _slug,
    builder: (controller, activate) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        labelled(
          TabBar(
            controller: controller,
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [for (final s in _sections) Tab(text: s.name)],
          ),
        ),
        const SizedBox(height: 16),
        PanelBox(
          child: TabBarView(
            controller: controller,
            children: [
              for (final s in _sections) namedPanel(_slug, s, activate),
            ],
          ),
        ),
      ],
    ),
  );
}
// #endregion

// #region good-scrollable-icons
/// Five icon-only tabs in a `TabBar(isScrollable: true)`, wider than a
/// phone. Each is named by `Icon(semanticLabel:)`. Messages has a badge: the
/// drawn "3" is left out, and the tab's name says what it counts,
/// "Messages, 3 new".
class GoodScrollableIcons extends StatelessWidget {
  const GoodScrollableIcons({super.key});

  static const _slug = 'good-scrollable-icons';
  static const _sections = [overview, messages, activity, files, people];

  @override
  Widget build(BuildContext context) => TabsDemo(
    slug: _slug,
    sections: _sections,
    builder: (controller, activate) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        labelled(
          TabBar(
            controller: controller,
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            labelPadding: const EdgeInsets.symmetric(horizontal: 32),
            tabs: [
              for (final s in _sections)
                Tab(
                  icon: s == messages
                      ? Badge(
                          label: const ExcludeSemantics(child: Text('3')),
                          child: Icon(
                            s.icon,
                            semanticLabel: '${s.name}, 3 new',
                          ),
                        )
                      : Icon(s.icon, semanticLabel: s.name),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        PanelBox(
          child: TabBarView(
            controller: controller,
            children: [
              for (final s in _sections) namedPanel(_slug, s, activate),
            ],
          ),
        ),
      ],
    ),
  );
}
// #endregion

// #region bad-no-selected-state
/// Tabs made of `TextButton`s, with a line drawn under the open one.
class BadNoSelectedState extends StatelessWidget {
  const BadNoSelectedState({super.key});

  static const _slug = 'bad-no-selected-state';
  static const _sections = [overview, activity, files];

  // Defect: nothing says which panel is open. The line under the open tab
  // is only drawn: no button has a selected state. (On the web a text
  // button has no tab role either, which cannot be separated here.)
  @override
  Widget build(BuildContext context) => TabsDemo(
    slug: _slug,
    builder: (controller, activate) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        labelled(
          Row(
            children: [
              for (final (i, s) in _sections.indexed)
                Expanded(
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          width: 3,
                          color: i == controller.index
                              ? Theme.of(context).colorScheme.primary
                              : Colors.transparent,
                        ),
                      ),
                    ),
                    child: TestId(
                      'c07-$_slug-${s.id}',
                      child: TextButton(
                        onPressed: () => controller.index = i,
                        child: Text(s.name),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        PanelBox(
          child: TabBarView(
            controller: controller,
            children: [
              for (final s in _sections) namedPanel(_slug, s, activate),
            ],
          ),
        ),
      ],
    ),
  );
}
// #endregion

// #region bad-panel-merged
/// `good-material` with each page put straight into the `TabBarView`.
class BadPanelMerged extends StatelessWidget {
  const BadPanelMerged({super.key});

  static const _slug = 'bad-panel-merged';
  static const _sections = [overview, activity, files];

  // Defect: the panel's heading and its two texts are one item, because the
  // tab panel's node takes them all in: one long heading on Android and iOS,
  // the panel's name, with no heading, on the web. Nothing gives the panel
  // its tab's name either; both come from putting the page straight into the
  // TabBarView.
  @override
  Widget build(BuildContext context) => TabsDemo(
    slug: _slug,
    builder: (controller, activate) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        labelled(
          TabBar(
            controller: controller,
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [for (final s in _sections) Tab(text: s.name)],
          ),
        ),
        const SizedBox(height: 16),
        PanelBox(
          child: TabBarView(
            controller: controller,
            children: [
              for (final s in _sections) PanelContent(_slug, s, activate),
            ],
          ),
        ),
      ],
    ),
  );
}
// #endregion

// #region bad-cupertino-tab-bar
/// Cupertino's `CupertinoTabBar` under the panel it switches.
class BadCupertinoTabBar extends StatelessWidget {
  const BadCupertinoTabBar({super.key});

  static const _slug = 'bad-cupertino-tab-bar';
  static const _sections = [overview, activity, files];

  // Defect: Flutter's Tab key never reaches the tabs: no item of a
  // CupertinoTabBar takes Flutter's keyboard focus. (On the web its tabs are
  // also buttons, in no tab list, and its panel is no tab panel, which
  // cannot be separated here.)
  @override
  Widget build(BuildContext context) => TabsDemo(
    slug: _slug,
    builder: (controller, activate) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        PanelBox(
          child: namedPanel(_slug, _sections[controller.index], activate),
        ),
        CupertinoTabBar(
          currentIndex: controller.index,
          onTap: (i) => controller.index = i,
          items: [
            for (final s in _sections)
              BottomNavigationBarItem(icon: Icon(s.icon), label: s.name),
          ],
        ),
      ],
    ),
  );
}
// #endregion
