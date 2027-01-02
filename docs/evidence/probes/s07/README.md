# S07 probe: every landmark role Flutter has, and the widgets that might set one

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
- **No widget is a landmark**: p22, p23, p24 and p27 have none of the eight.
  A `SearchBar` is a `searchbox`. In a region named "Search" (p28) it is in a
  region, not in a search landmark.
- **Without `explicitChildNodes`** two texts become the landmark's name, "One
  Two", and the landmark holds nothing (p21, p25). `container: true` alone
  does not prevent it.
- **Two regions with one name** (p19) are both called "Details", and two
  complementary landmarks with no name (p29) are both there in a release
  build.
- Enter in a field of Flutter's `<form>` does not load the page again. In the
  plain HTML form it does.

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
