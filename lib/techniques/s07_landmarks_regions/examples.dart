import 'package:flutter/material.dart';
import 'package:flutter/semantics.dart';

import '../../catalog/test_id.dart';

// Every example is a button that opens a page on a screen of its own. Its
// landmarks are documented roles on containers (`Semantics(role:)`). They
// reach the web only: on Android and iOS a landmark says nothing
// (docs/flutter-limitations.md, FL-019), so each section has a heading as
// well, which every platform can use. Flutter has no role for two landmarks
// (FL-900). The banner comes from the header flag of a container; a search
// landmark has no such way, and no example shows a search.

// #region shared
/// A landmark round one section of a page.
///
/// `explicitChildNodes` keeps what is in the section as nodes of its own.
/// Without it the texts of a section that holds nothing but text become the
/// landmark's name, and the section is empty (docs/flutter-limitations.md,
/// FL-019).
///
/// A [label] is the landmark's name. It is left out where the page has one
/// landmark of its role: on Android and iOS it is a stop of its own that says
/// the name and nothing else (FL-320).
Widget landmark(SemanticsRole role, {String? label, required Widget child}) =>
    Semantics(
      container: true,
      explicitChildNodes: true,
      role: role,
      label: label,
      child: child,
    );

/// The banner: the top of the page, its app bar.
///
/// `SemanticsRole` has no banner. On the web the engine makes a container
/// with the header flag a `<header>` element, which is a banner when it is in
/// no main, navigation or complementary landmark
/// (docs/flutter-limitations.md, FL-900). On Android the container has no name
/// and is no stop. The title needs a heading level of its own (S05), and is a
/// text and nothing more: one that holds a button or a picture would be a
/// second banner, or a heading round them (FL-902). Buttons go in `actions`.
PreferredSizeWidget banner(AppBar bar) => PreferredSize(
  preferredSize: bar.preferredSize,
  child: Semantics(
    container: true,
    explicitChildNodes: true,
    header: true,
    child: bar,
  ),
);

/// The example: a button, `s07-<slug>-open`, that opens [page].
class OpenPage extends StatelessWidget {
  const OpenPage({super.key, required this.slug, required this.page});

  final String slug;
  final Widget page;

  @override
  Widget build(BuildContext context) => Align(
    alignment: AlignmentDirectional.centerStart,
    child: TestId(
      's07-$slug-open',
      child: FilledButton(
        onPressed: () =>
            Navigator.of(context)
                .push(MaterialPageRoute<void>(builder: (_) => page)),
        child: const Text('Open the page'),
      ),
    ),
  );
}

/// A page with its title, a level 1 heading, in an app bar, and [sections]
/// under it. The app bar is in a [banner] unless [hasBanner] is false.
///
/// The title names the page for the browser as well (`Title`, S06). The
/// sections scroll clear of the system bars (`SafeArea`), and their group
/// keeps the app bar's Back out of their focus order once they have scrolled
/// (docs/flutter-limitations.md, FL-422).
class SitePage extends StatelessWidget {
  const SitePage({
    super.key,
    required this.title,
    required this.sections,
    this.hasBanner = true,
  });

  final String title;
  final List<Widget> sections;
  final bool hasBanner;

  @override
  Widget build(BuildContext context) {
    final bar = AppBar(title: Semantics(headingLevel: 1, child: Text(title)));
    return Title(
      title: title,
      color: Theme.of(context).colorScheme.primary,
      child: Scaffold(
        appBar: hasBanner ? banner(bar) : bar,
        body: SafeArea(
          child: FocusTraversalGroup(
            child: SingleChildScrollView(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: sections,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// How a section looks: a band across the page, tinted or not.
class Band extends StatelessWidget {
  const Band({super.key, this.tinted = false, required this.children});

  final bool tinted;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: tinted
        ? Theme.of(context).colorScheme.surfaceContainerHigh
        : Theme.of(context).colorScheme.surface,
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 8,
        children: children,
      ),
    ),
  );
}

/// The heading of a section. `headingLevel` and `header` together are a
/// heading on every platform (S05).
class SectionHeading extends StatelessWidget {
  const SectionHeading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Semantics(
    headingLevel: 2,
    header: true,
    child: Text(text, style: Theme.of(context).textTheme.titleLarge),
  );
}

/// The way to the library's other pages. They are buttons: no Flutter widget
/// gives a link (docs/flutter-limitations.md, FL-831).
class SiteNavigation extends StatelessWidget {
  const SiteNavigation({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context) => Band(
    tinted: true,
    children: [
      Wrap(
        children: [
          for (final name in ['Events', 'Contact'])
            TestId(
              's07-$slug-${name.toLowerCase()}',
              child: TextButton(
                // A line in the text colour while the button has keyboard
                // focus: its own tint is under 3:1 (FL-430).
                style: ButtonStyle(
                  side: WidgetStateProperty.resolveWith(
                    (states) => states.contains(WidgetState.focused)
                        ? BorderSide(
                            color: Theme.of(context).colorScheme.onSurface,
                            width: 2,
                          )
                        : null,
                  ),
                ),
                onPressed: () => Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => SitePage(
                      title: name,
                      sections: [
                        landmark(
                          SemanticsRole.main,
                          child: Band(children: [Text('The page $name.')]),
                        ),
                      ],
                    ),
                  ),
                ),
                child: Text(name),
              ),
            ),
        ],
      ),
    ],
  );
}

/// What the library's first page is about: new books, and a button that
/// counts how often it was pressed.
class NewBooks extends StatefulWidget {
  const NewBooks({super.key, required this.slug});

  final String slug;

  @override
  State<NewBooks> createState() => _NewBooksState();
}

class _NewBooksState extends State<NewBooks> {
  int _reserved = 0;

  @override
  Widget build(BuildContext context) => Band(
    children: [
      const SectionHeading('New books'),
      const Text('Three new books came in this week.'),
      TestId(
        's07-${widget.slug}-reserve',
        child: FilledButton(
          onPressed: () => setState(() => _reserved++),
          child: const Text('Reserve a book'),
        ),
      ),
      Text('Reserved: $_reserved'),
    ],
  );
}

/// What stands beside the page's main content.
const openingHours = Band(
  tinted: true,
  children: [
    SectionHeading('Opening hours'),
    Text('Monday to Friday, 9 to 5.'),
  ],
);

/// The foot of every page of the library.
const siteFooter = Band(children: [Text('Fern Library, founded in 1921.')]);

/// The page about visiting the library: two sections in the main content,
/// each a region with a name.
Widget visitPage({required String hours, required String way}) => SitePage(
  title: 'Visit us',
  sections: [
    landmark(
      SemanticsRole.main,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          landmark(SemanticsRole.region, label: hours, child: openingHours),
          landmark(
            SemanticsRole.region,
            label: way,
            child: const Band(
              children: [
                SectionHeading('Getting here'),
                Text('Bus 12 stops at the door.'),
              ],
            ),
          ),
        ],
      ),
    ),
  ],
);

/// The page with a form. [form] goes round its heading, fields and button.
Widget suggestionsPage(String slug, Widget Function(Widget child) form) =>
    SitePage(
      title: 'Suggestions',
      sections: [
        landmark(SemanticsRole.main, child: form(BookForm(slug: slug))),
      ],
    );

/// Two fields and a button that counts how often it was pressed.
class BookForm extends StatefulWidget {
  const BookForm({super.key, required this.slug});

  final String slug;

  @override
  State<BookForm> createState() => _BookFormState();
}

class _BookFormState extends State<BookForm> {
  int _sent = 0;

  @override
  Widget build(BuildContext context) => Band(
    children: [
      const SectionHeading('Suggest a book'),
      const TextField(decoration: InputDecoration(labelText: 'Title')),
      const TextField(decoration: InputDecoration(labelText: 'Author')),
      TestId(
        's07-${widget.slug}-send',
        child: FilledButton(
          onPressed: () => setState(() => _sent++),
          child: const Text('Send'),
        ),
      ),
      Text('Sent: $_sent'),
    ],
  );
}
// #endregion

// #region good-page
/// Each section of the page is the landmark that says what it is: banner,
/// navigation, main, complementary and content info. Each is there once, so
/// none needs a name.
class GoodPage extends StatelessWidget {
  const GoodPage({super.key});

  static const slug = 'good-page';

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: slug,
    page: SitePage(
      title: 'Fern Library',
      sections: [
        landmark(
          SemanticsRole.navigation,
          child: const SiteNavigation(slug: slug),
        ),
        landmark(SemanticsRole.main, child: const NewBooks(slug: slug)),
        landmark(SemanticsRole.complementary, child: openingHours),
        landmark(SemanticsRole.contentInfo, child: siteFooter),
      ],
    ),
  );
}
// #endregion

// #region good-named-regions
/// Two regions in the main content, each named by the words of its visible
/// heading.
class GoodNamedRegions extends StatelessWidget {
  const GoodNamedRegions({super.key});

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: 'good-named-regions',
    page: visitPage(hours: 'Opening hours', way: 'Getting here'),
  );
}
// #endregion

// #region good-form
/// The form role with a name, the words of the form's visible heading. On
/// the web a form is a landmark only where it has a name.
class GoodForm extends StatelessWidget {
  const GoodForm({super.key});

  static const slug = 'good-form';

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: slug,
    page: suggestionsPage(
      slug,
      (child) =>
          landmark(SemanticsRole.form, label: 'Suggest a book', child: child),
    ),
  );
}
// #endregion

// #region bad-no-landmarks
/// Defect: only the layout shows the page's sections. They are the same as
/// in `good-page`, and none is a landmark.
class BadNoLandmarks extends StatelessWidget {
  const BadNoLandmarks({super.key});

  static const slug = 'bad-no-landmarks';

  @override
  Widget build(BuildContext context) => const OpenPage(
    slug: slug,
    page: SitePage(
      title: 'Fern Library',
      hasBanner: false,
      sections: [
        SiteNavigation(slug: slug),
        NewBooks(slug: slug),
        openingHours,
        siteFooter,
      ],
    ),
  );
}
// #endregion

// #region bad-main-round-all
/// Defect: the main landmark is round the whole screen, so a jump to the main
/// content lands on the app bar, with the navigation still to pass. The app
/// bar is no banner there either: a header in the main landmark is not one.
///
/// The page has no side section and no footer: Flutter's debug check refuses
/// those two roles inside a main landmark.
class BadMainRoundAll extends StatelessWidget {
  const BadMainRoundAll({super.key});

  static const slug = 'bad-main-round-all';

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: slug,
    page: landmark(
      SemanticsRole.main,
      child: SitePage(
        title: 'Fern Library',
        sections: [
          landmark(
            SemanticsRole.navigation,
            child: const SiteNavigation(slug: slug),
          ),
          const NewBooks(slug: slug),
        ],
      ),
    ),
  );
}
// #endregion

// #region bad-same-name
/// Defect: both regions have the name "Details", so nothing in a list of the
/// page's landmarks tells one from the other.
class BadSameName extends StatelessWidget {
  const BadSameName({super.key});

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: 'bad-same-name',
    page: visitPage(hours: 'Details', way: 'Details'),
  );
}
// #endregion

// #region bad-form-no-name
/// Defect: the form has no name, so it is no landmark. It is Flutter's `Form`
/// widget, which has the form role and no parameter for a name
/// (docs/flutter-limitations.md, FL-901).
class BadFormNoName extends StatelessWidget {
  const BadFormNoName({super.key});

  static const slug = 'bad-form-no-name';

  @override
  Widget build(BuildContext context) => OpenPage(
    slug: slug,
    page: suggestionsPage(slug, (child) => Form(child: child)),
  );
}
// #endregion
