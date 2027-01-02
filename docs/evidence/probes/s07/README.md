# S07 probe: every landmark role Flutter has, the widgets that might set one, and the banner

Three rounds. The first is the six roles, `p01` to `p29`. The second, added after
a review found that the first had missed the banner, is the header flag and the
pickers, `q01` to `q51`, [below](#second-round-the-banner-and-the-pickers). The third,
after a second review, is titles, pages and forms unlike those measured before,
`r01` to `r16`, [at the end](#third-round-other-titles-pages-and-forms).

Run on 2027-01-02, Flutter 3.47.5, before the S07 examples were final. The
fixture is `probe.dart.txt`, a second entry point and not part of the app:
twenty-nine fixtures, `p01` to `p29`, one per route. Each screen has a title,
"Before", the fixture and "After"; p18 and p22 to p24 are whole screens.
"Landmark" below is `Semantics(container: true, explicitChildNodes: true,
role:)`, with a `label:` where it says "named". The navigation role is not
probed alone: I15 and I16 did that
([probes/i15](../i15/README.md), [probes/i16](../i16/README.md)).

| # | What is between "Before" and "After" |
| --- | --- |
| p01, p02 | A text and a button in a main landmark; the same, named |
| p03, p04 | In a complementary landmark; named |
| p05, p06 | In a content info landmark; named |
| p07, p08 | In a region named by the words of its heading; in a region with no name |
| p09, p10 | A field and a button in the form role, named; with no name |
| p11 | The same in Flutter's `Form` |
| p12, p15 | `Form` in a named container; `Form` with `Semantics(label:)` round it |
| p13, p14 | `Form` in the form role, named; `Form` in a region, named |
| p16, p17 | A page in four landmarks, none named; the same page with none |
| p18 | A main landmark round a whole screen, app bar and navigation included |
| p19, p20 | Two regions with one name; with two |
| p21, p25 | The main role on two texts with no `explicitChildNodes`; the same with `container: true` |
| p22 | Material: `AppBar`, `SearchAnchor`, `BottomAppBar` |
| p23, p24 | Cupertino: page scaffold, navigation bar, search field, form section; a large-title bar with search |
| p26 | A named container with no role |
| p27, p28 | `SearchBar`; `SearchBar` in a region named "Search" |
| p29 | Two complementary landmarks, neither named |

`landmarks_control.html` is plain HTML read beside them: the eight elements
that are landmarks, a `section` with no name and a `form` with no name.

How each platform was looked at, and the raw output:

- **Web**: Chromium on macOS, the probe's release build, headless, with a
  throwaway Playwright spec (`s07_probe.spec.js.txt`,
  `s07probe.config.js.txt`): the elements with their roles and `aria-`
  attributes, Chromium's accessibility tree, how many of each landmark
  Playwright's role locators find, the Tab stops, and, for the forms, whether
  Enter in a field loads the page again. `web.txt`; 36 tests passed.
- **Android**: the Pixel 10a emulator, Android 17, 1080 by 2424, with a
  throwaway instrumented test (`ProbeS07Test.kt.txt`, run by
  `probe_android.py.txt`) on all fixtures but p08, p22, p23, p24 and p29. The
  tree: `android-tree.txt`. TalkBack: focus moved to each named node between
  "Before" and "After", speech read from its log: `android-talkback.md`, with
  the stops in `android-talkback-markers.txt`.
- **iOS**: not run. Xcode could not be used on that day.
- **VoiceOver on the web**: not run.

## What it found

Web:

- Each of the roles is the landmark it says: `main`, `complementary`,
  `contentinfo`, `region` and `form`, in Chromium's tree and to role locators.
  A label is its name. None is a Tab stop, and what is inside does not change.
- **A region with no name** (p08) has `role="region"` in the page, and
  Chromium's tree leaves it out. A debug build refuses it.
- **A form with no name** (p10), and Flutter's `Form` (p11), is a `<form>`
  element. Chromium's tree says `form ""`, and role locators do not count it,
  as with the plain HTML form that has no name.
- **Nothing round a `Form` names it.** A label round it is a group with the
  form inside (p12, p15). The form role with a name round it is a form landmark with a
  second form, without a name, inside (p13). A region round it is a region
  (p14).
- **The bars and the search field of p22, p23, p24 and p27 are in none of the
  eight.** Their titles are plain texts; the second round has others.
  A `SearchBar` is a `searchbox`. In a region named "Search" (p28) it is in a
  region, not in a search landmark.
- **Without `explicitChildNodes`** two texts become the landmark's name, "One
  Two", and the landmark holds nothing (p21, p25). `container: true` alone
  does not prevent it.
- **Two regions with one name** (p19) are both called "Details", and two
  complementary landmarks with no name (p29) are both there in a release
  build.
- Enter in a field of Flutter's `<form>` does not load the page again. In the
  plain HTML form it does. Each had one text field and no submit button; with two
  fields a browser does not send the HTML form either.

Android:

- **No role says anything.** Each landmark is an `android.view.View` with no
  role description and no pane title of its own (the only pane is the
  route's). With no name it is no stop, and TalkBack says of the page in four
  landmarks (p16) exactly what it says of the same page with none (p17).
- **A name is a stop of its own** that says the name and nothing else: "Books"
  (p02), "Related" (p04), "Legal" (p06), "Ask us" (p09). A region named by its
  heading is heard twice, "Opening hours", then "Opening hours / Heading"
  (p07). A name with no role is the same (p26). What is inside is read without
  it.
- A form with no name, and Flutter's `Form`, add nothing (p10, p11).
- Without `explicitChildNodes` the two texts are one stop, "One Two" (p21,
  p25).
- The fields of the form fixtures, and that of `SearchBar`, are not among the
  stops: the probe moved focus to nodes with a description, and a field's
  label is its hint.

## Second round: the banner and the pickers

Run on 2027-01-02, Flutter 3.47.5. The first round looked for landmarks among
the roles and in bars with a plain text title, and its report said that Flutter
has no banner. The web engine makes one of the header flag. The fixture is
`probe_banner.dart.txt`, fifty-one whole screens. "Header container" is
`Semantics(container: true, explicitChildNodes: true, header: true)`.

| # | What |
| --- | --- |
| q01 to q05 | A header container round an `AppBar` with a title and a button; with no `explicitChildNodes`; with a label; with a title that has level 1; the same with `excludeHeaderSemantics` |
| q06 to q09 | In the body: round a text and a button, with and without `explicitChildNodes`; round a text, with and without |
| q10 | q04 with the whole screen in `main` |
| q11 to q16 | q06 in `main`, a named region, `complementary`, `navigation`, `contentInfo`, a named form |
| q17 to q23 | `AppBar`: a text; a text and a button; two texts; a button; a text with its own level and a button; text and button with `excludeHeaderSemantics`; one level round both |
| q24 to q29, q47 | `SliverAppBar`: a text; a text and a button; `flexibleSpace` with a text, a text and a button, a text over a picture; `.large`; `.medium` |
| q30 to q36 | `CupertinoNavigationBar`: a text, a text and a button, two texts; `.large` with a text, a text and a button; `CupertinoSliverNavigationBar` with the same two |
| q37 to q39 | In the body, a section's title and a button: the flag round both; the same in `main`; the flag on the text alone |
| q40 to q44 | Dialogs: date picker in input mode and calendar mode, time picker in dial and input mode, date range picker in input mode |
| q45, q46 | A page with navigation, main and content info, its app bar in a header container; in none |
| q48, q50, q51 | A title's text with a level of its own: beside a button with `excludeHeaderSemantics`; in `SliverAppBar.large`; beside a button in a `CupertinoNavigationBar` |
| q49 | q29 on a page that scrolls, before and after scrolling |

`banner_control.html` is plain HTML with a `header` in each kind of place.

- **Web**: as in the first round, each fixture with the browser reporting a Mac
  and reporting Linux ([FL-304](../../../flutter-limitations.md#fl-304)):
  `s07_probe_banner.spec.js.txt`, `web-banner.txt`. 104 tests passed.
- **Android**: `ProbeBannerS07Test.kt.txt`, run by the same
  `probe_android.py.txt`, on q01 to q09, q17 to q21, q23, q25, q27 to q29, q31,
  q34, q36, q37, q39, q45, q46 and q48: `android-banner-tree.txt`,
  `android-banner-talkback.md`, `android-banner-talkback-markers.txt`.
- **iOS and VoiceOver on the web**: not run.

### What it found

Web. What the two reported platforms differ in is the route's description and the
pickers' "Dismiss"; no landmark and no heading differs.

| Fixture | Chromium's tree | Role locator `banner` | Headings |
| --- | --- | --- | --- |
| q01, q02 | banner, no name | 1 | the title, level 2 |
| q03 | banner "Site" | 1 | the title, level 2 |
| q04, q05 | banner, no name | 1 | the title, level 1 |
| q06, q07 | banner (q07 named by its text, "Site") | 1 | none of its own |
| q08 | banner | 1 | none of its own |
| q09 | heading "Site" | 0 | "Site", level 2 |
| q10, q11, q13, q14: in main, complementary, navigation | sectionheader | 0 | as without |
| q12: in a named region | **banner** | **0** | as without |
| q15, q16: in content info, form | banner | 1 | as without |
| q17, q24, q26, q30, q33, q35: a plain text title | heading | 0 | the title, level 2 |
| q19, q32: two texts | one heading of both | 0 | both, level 2 |
| q18, q25, q27, q31, q34, q36: a text and a button | banner named by the text | 1 | **none** |
| q20: a button | banner | 1 | **none** |
| q28: a text over a picture | banner named by the text | 1 | **none** |
| q29, q47: `.large`, `.medium`, a plain text | an empty banner, and the title as a text | 1 | **none**; scrolled, the title, level 2, and no banner (q49) |
| q21, q23, q51 | heading with the button in it | 0 | the text, level 1 |
| q22 | a text and a button | 0 | none |
| q48 | heading, and the button beside it | 0 | the text, level 1 |
| q50 | an empty banner, and a heading | 1 | the title, level 1 |
| q37 | banner "New books" in the page's content | 1 | not the section's title |
| q38: the same in main | sectionheader "New books" | 0 | not the section's title |
| q39 | heading | 0 | "New books", level 2 |
| q40, q42, q43 | dialog with `form ""` | 0, and `form` 0 | none |
| q41, q44 | dialog, no form | 0 | none |
| q45 | banner, navigation, main, contentinfo | 1 | level 1 and 2 |
| q46 | navigation, main, contentinfo | 0 | level 1 and 2 |

In `banner_control.html` a `header` in `main`, `section`, `aside` and `nav` is a
`sectionheader`. In an element that has only the `role` of a region, and in one
of content info, a form or a dialog, it is a banner.

Android:

- **The header container changes nothing that is said.** It is a `View` with no
  name, not a heading and not focusable. The page with it (q45) has the same
  named nodes at the same places as the page without (q46), the same pane title,
  and TalkBack says the same at each. So do q01, q02, q04 and q05 as an app bar
  with a title and a button does without it.
- With a label it is a stop that says the label, "Site" (q03).
- **The flag makes no heading**, alone or round more: q01, q08, q09, q17, q18,
  q37 and q39 are read with no "Heading". A level does (q04, q21, q23, q48).
- A title over a picture with a label is one node, an image named by both (q28).
- The pane title, which TalkBack has for a new screen, is the bar's title, and a
  single space with `excludeHeaderSemantics` (q05, q48), a button as the title
  (q20), a Cupertino bar (q31, q34, q36) and an open `SliverAppBar.large`
  (q29).
- Focus was sent to each named node, after "After", where a screen opens with
  TalkBack on its first node already. TalkBack's own "next" was not used.

## Third round: other titles, pages and forms

Run on 2027-01-02, Flutter 3.47.5. The advice after the second round was to give
a compound title's text a heading level. This round measured what that does to
other titles, and the arrangement with the button outside the title. The fixture
is `probe_titles.dart.txt`, sixteen whole screens. "h1" is
`Semantics(headingLevel: 1, child: Text(...))`.

- **Web**: `s07_probe_titles.spec.js.txt`, `web-titles.txt`, run as the second
  round was, reporting a Mac and reporting Linux. 32 tests passed, and no
  landmark, heading or button differs between the two.
- **Android**: `ProbeTitlesS07Test.kt.txt` on r01 to r13:
  `android-titles-tree.txt`, `android-titles-talkback.md`,
  `android-titles-talkback-markers.txt`. TalkBack was sent to each named node.
- **iOS and VoiceOver on the web**: not run.

| # | What | Chromium's tree | Android 17 |
| --- | --- | --- | --- |
| r01 | `AppBar`: h1, the button in `actions` | heading, and the button beside it; no banner | "r01 Title / Heading", "Change / Button"; pane title "r01 Title" |
| r02 | `CupertinoNavigationBar`: h1, the button in `trailing` | the same | the same stops; pane title a space |
| r03, r04 | `SliverAppBar.large`, `.medium`: h1, the button in `actions` | an empty banner, the button, the heading | "Change / Button", then the title, "Heading"; pane title a space |
| r05 | `CupertinoSliverNavigationBar`: h1, `trailing` | as r02, both after the page's content in the tree | as r02 |
| r06 | `flexibleSpace`: h1 over a picture with a label | heading "r06 Title" with the image inside | one node, "A shelf of books r06 Title / Image. Heading" |
| r07 | `AppBar`: a button whose text is h1 | an empty banner with a heading in it that Tab stops on; **no button** | "r07 Title / Button. Heading" |
| r08 | `AppBar`: the level round that button | a heading with the button inside; no banner | a heading with no name round the button, "r08 Title / Button" |
| r09 | `AppBar`: h1 and a second text | one heading of both | "r09 Title Subtitle / Heading" |
| r10 | A section's heading in main, "See all" beside it | heading and button, no banner | "New books / Heading", "See all / Button" |
| r11 | The header container round a bar whose title is a text and a button | **two banners**, one in the other, and no heading | "r11 Title", "Change / Button" |
| r12 | The header container round a bar with h1 and a `TabBar` | one banner with the heading and the tabs | the title, "Heading", and the tabs |
| r13 | `SliverSemantics` with the header flag round a `SliverAppBar` | one banner with the heading and the button | the title, "Heading", and the button |
| r14 | Main round a `ListView` that is the body; a floating action button and a `BottomAppBar` | main with the list; the two others in no landmark | not run |
| r15 | A `Form` with one field in the named form role, in main | `form "Ask us"` with `form ""` inside; one form landmark; Enter loads nothing | not run |
| r16 | A `Form` with one field in main | `form ""`, no form landmark; Enter loads nothing | not run |

r03 to r05 had too little under the bar to scroll it together: the lines "AFTER
SCROLLING" in `web-titles.txt` are of the open bar.
