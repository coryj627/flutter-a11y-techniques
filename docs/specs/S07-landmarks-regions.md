# Spec: S07 Landmarks and regions

Status: Draft 1 (2027-01-02), written with the build. Wave 9. Flutter pin:
3.47.5. **Not run yet: iOS, and VoiceOver on the web** (section 6.1).

A page is laid out in sections: the way to other pages, the content, what
stands beside it, the foot. A landmark says in the tree what each section is,
so that a screen reader can list the sections and jump to one.

Related techniques own the parts: the navigation landmark was measured round a
navigation bar in [I15](I15-navigation-structure.md) and round a breadcrumb
trail in [I16](I16-breadcrumb.md), and is not measured again here; headings
are [S05](S05-headings.md); a named group of controls is
[S09](S09-content-grouping.md); a form's fields are
[F01](F01-text-fields.md) to [F06](F06-error-identification.md).

## 1. Rule

Each section that the layout sets apart is a landmark whose role says what it
is. The page's main content, and nothing else, is in one main landmark. Two
landmarks of one role have names that tell them apart. A region and a form
always have a name: the words of the heading they begin with.

## 2. Platforms

Proposed by the build; the owner has not confirmed them.

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Limitation | Limitation |

- **Web.** Flutter gives no way to a search landmark (R3)
  ([FL-900](../flutter-limitations.md#fl-900)): `SemanticsRole` has no value for
  it, and none of the roles that the web engine writes is a search. No
  workaround was found. The status rests on that alone. Six of the other seven
  are roles and work in Chromium's tree. The seventh, the banner, has no role
  either: it comes from the header flag on a container, and works too (section
  8 on how far that is documented). Flutter's `Form` is no landmark, since it
  cannot be given a name ([FL-901](../flutter-limitations.md#fl-901)); the form role with a
  label is, and is a documented way to it.
- **iOS.** R10 is not met: a labelled group or landmark is a stop of its own,
  and its name is not said with what is in it
  ([FL-019](../flutter-limitations.md#fl-019),
  [FL-320](../flutter-limitations.md#fl-320)). The iOS embedder does not set
  `accessibilityContainerType`, which is what makes a native container (source
  read). No workaround was found. This rests on the batch 0, S09, I15 and I16
  probes. The S07 examples have not been run on iOS.
- **Android.** A landmark's role is nowhere in the tree, and TalkBack says
  nothing of it ([FL-019](../flutter-limitations.md#fl-019)). Its name is a
  stop of its own ([FL-320](../flutter-limitations.md#fl-320)). No workaround
  was found.

**To decide for the web.** No example has a search, and a page without one
meets every requirement here on the web. "Applies" would be the other status, if
R3 is taken as a rule for pages with a search only. The build proposes
"limitation", by the owner's rule that a sourced requirement with no documented
workaround is one.

**To decide for Android.** The Android reference repositories have no page on
landmarks (section 4), and by I16's decision what only a web document asks for is not
counted on Android and iOS. Counted so, Android has no unmet requirement, and
"not applicable" would be the other status. The build proposes "limitation":
the rule of this technique is the landmark itself, a Flutter app gives the
role on every platform from one line of code, and on Android it does nothing.

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example: the three called good are what can be reached there. On the web they
meet every requirement but R3, which none of them has a use for.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | Spacing and colour show the page's sections. Landmarks are one way to have them in the tree |
| [2.4.1 Bypass Blocks](https://www.w3.org/TR/WCAG22/#bypass-blocks) | A jump to the main landmark goes past the navigation. Headings are another sufficient way ([H69](https://www.w3.org/WAI/WCAG22/Techniques/html/H69)); [ARIA11](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11) is the one for landmarks |

Neither criterion requires a landmark. Every section of the examples that
holds more than buttons or one line has a heading, so no bad example is
claimed to fail a criterion: each breaks the landmark practice.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | All the content that can be perceived is in a landmark, each with a role that means what the section is | [APG: Landmark Regions](https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions/), steps 1 and 2; [MDN: landmark role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/landmark_role) |
| R2 | The site's own content at the top of each page is a banner | APG; [MDN: banner role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/banner_role), [header](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/header) |
| R3 | A search is a search landmark, not a form | APG; [MDN: search role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/search_role), [search](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/search) |
| R4 | One main landmark, for the page's main content. It is an alternative to a skip link | APG; [MDN: main role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/main_role), [main](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/main) |
| R5 | Main, complementary, contentinfo and banner are in no other landmark | APG, step 2; [MDN: contentinfo role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/contentinfo_role), [complementary role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/complementary_role) |
| R6 | Where a role is there more than once, each landmark has a name of its own. Where it is there once, it may need none | APG, step 3 |
| R7 | A region has a name | APG; [MDN: region role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/region_role), [section](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/section) |
| R8 | A form has a name: without one it is no landmark | APG; [MDN: form role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/form_role), [form](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form) |
| R9 | A section that begins with a heading has that heading as its name; the role is not a word in the name | APG, step 3 |
| R10 | VoiceOver can jump between the containers with the rotor, and says a container's name when focus first comes to something in it | [iOS SwiftUI: Containers](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Containers.md), which has containers "mimic the behavior of ARIA Landmarks" |

MDN also asks that landmarks be few, for the larger sections only. The Android
reference repositories have no page on landmarks.

Met by the good examples:

| | Web | Android | iOS (from earlier probes) |
| --- | --- | --- | --- |
| R1 every section | yes | no ([FL-019](../flutter-limitations.md#fl-019)) | no |
| R2 banner | yes, by the header flag ([FL-900](../flutter-limitations.md#fl-900)) | the flag changes nothing | the same, by source read |
| R3 search | **no** ([FL-900](../flutter-limitations.md#fl-900)) | no | no |
| R4 one main, R5 top level | yes | no role | no role |
| R6, R7, R8 names | yes | the name is a stop of its own ([FL-320](../flutter-limitations.md#fl-320)) | the same |
| R9 the heading's words | yes, given twice ([FL-019](../flutter-limitations.md#fl-019)) | the words are two stops | the same |
| R10 rotor and name on entry | not asked | not asked | **no** ([FL-320](../flutter-limitations.md#fl-320)) |

Flutter references for the mechanism:

- [`SemanticsRole`](https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html)
  and [`Semantics`](https://api.flutter.dev/flutter/widgets/Semantics-class.html)
- [Web accessibility](https://docs.flutter.dev/ui/accessibility/web-accessibility),
  "Using SemanticsRole in Flutter for web". Read on 2027-01-02, when it
  described Flutter 3.50. It says that from 3.50 a named route with a label is
  a region landmark. Under 3.47.5 it is not: re-check every tree here when the
  pin changes, the banner first: inside an element with the role of a region
  Chromium's tree still says banner, and Playwright's role locator does not
  count it (probe q12).
- [`SemanticsProperties.header`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/header.html),
  for the banner. Section 8 says what it documents.

Comparison bar: plain HTML with all eight landmarks, in the probe and in the
web spec.

## 5. Examples

Each example is a button that opens a page of a small library's site on a
screen of its own. Each page, good or bad, names the document by its title
(`Title`, [S06](S06-screen-titles.md)) and scrolls clear of the system bars
(`SafeArea`). After Back the document keeps the closed page's title
([FL-300](../flutter-limitations.md#fl-300)).

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-page` | Material | An app bar, navigation, new books, opening hours beside them, and a foot, in five landmarks with no names | `Semantics(container: true, explicitChildNodes: true)` with `header: true` round the app bar, and with `role:` `navigation`, `main`, `complementary`, `contentInfo` round the rest | R1, R2, R4, R5, R6 |
| `good-named-regions` | Material | Two regions in the main content, each named by its heading's words | The same with `region` and `label:` | R1, R2, R4, R6, R7, R9 |
| `good-form` | Material | A form named by its heading's words | The same with `form` and `label:` | R1, R2, R4, R8, R9 |

The app bar of every page but that of `bad-no-landmarks` is in the same
container.

Three, because the sources have three different rules for names: none needed
where a role is there once, one each where it is there twice, and always for a
form.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-landmarks` | Only the layout shows the sections: `good-page` with no landmark | R1, R2, R4 | none claimed |
| `bad-main-round-all` | The main landmark is round the whole screen, app bar and navigation included | R4, and with it R2 and R5 | none claimed |
| `bad-same-name` | Both regions are called "Details" | R6, R9 | none claimed |
| `bad-form-no-name` | The form has no name, so it is no landmark: Flutter's `Form` widget as it comes | R8 | none claimed |

- **`bad-main-round-all`** has the same header container as the good pages. In
  the main landmark it is no banner (Chromium: `sectionheader`), so that is part
  of the one mistake. The page has no side section and no foot. Flutter's debug
  check refuses those two roles in a main landmark, and a page that stops with
  an error shows nothing. It does not look at where a navigation landmark or a
  banner is.
- **`bad-same-name`** passes Flutter's check, whose message asks for a unique
  label: only an empty one is refused.
- **Where the defects can be seen.** Those of `bad-no-landmarks` and
  `bad-main-round-all` are in the widget tree's roles and on the web only. On
  Android and iOS the pages are read as the good one is, and the tests there
  assert that: they fail when a landmark begins to say something. The
  missing or doubled name of the other two is seen on every platform.

### Not built

- **A search.** No way to its landmark was found
  ([FL-900](../flutter-limitations.md#fl-900)). A named region round a
  `SearchBar` is another landmark, and is in the log.
- **A title that is a banner by accident.** An app bar whose title holds a text
  and a button is a banner and no heading on the web
  ([FL-902](../flutter-limitations.md#fl-902)). What is lost is the heading,
  which is S05's subject; on Android and iOS such a title was no heading to
  begin with. It is measured in the probe, held by the widget tests, and told in
  the doc.
- **Cupertino and widgets variants.** A landmark is `Semantics` round a
  section, whatever is in it. The Cupertino widgets probed set no landmark role
  (p23, p24; q30 to q36), and no file of `packages/flutter/lib/src/cupertino`
  names one (source read). A second copy would show nothing new.
- **Two landmarks of one role with no name**, and a region with no name:
  Flutter's debug check refuses both.
- **The role as a word in the name** ("Site navigation"): the double word is
  heard only, and nothing was heard yet.
- **Links in the navigation.** None of Flutter's four navigation widgets gives
  one ([FL-831](../flutter-limitations.md#fl-831)).

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark on each example and its page; 200% text at 320 by 640 with no overflow and the same reading order. The whole tree of each page, as Android and as iOS: every landmark, its name and what is in it. The reading order: a landmark with no name is no stop, one with a name is a stop of its own. Each region's and form's name is its heading's words. A check of our own that main, complementary, content info and the banner are in no other landmark, but for the banner of `bad-main-round-all`: Flutter's does not know a form or a banner. The title each page sends. The last line of each page clear of the system bars, at the foot and the sides. A page with a main landmark pushed over another: no error in any frame. Tab, Enter, Space, the focus line. The header flag, and whether its node is a heading or a header by the web engine's rule. The SDK alone: the six roles; which titles of app bars and navigation bars are a heading and which a header; `BottomAppBar` and the search widgets, neither; `Form` and its name, and the two pickers that hold one; `explicitChildNodes`; the debug checks. |
| L3 web | Each page in the order of Chromium's accessibility tree, whole, with the browser reporting a Mac and reporting Linux ([FL-304](../flutter-limitations.md#fl-304)). How many of each of the eight landmarks role locators find, and that none is a Tab stop. What is in the banner and in the main landmark. Names beside headings. The navigation, Tab, Shift+Tab, Enter, Space. The document's title on each page and after Back. Enter in the only field of a Flutter `Form` (an F06 example: S07's forms have two fields, and no browser sends those on Enter without a submit button), beside the same form in plain HTML. 280 pixels. Plain HTML read by the same helpers. |
| L3 Android | Each page's nodes in the order of the tree, and which can be clicked. No node has a role description or a container title, and there is one pane at most, the route's. Each landmark's name is on a plain `View`. The navigation and Back. Tab the whole round, Enter and Space. |
| L3 iOS | The same but for panes and container titles. **Not compiled, not run.** |
| L4 TalkBack | Each stop's whole utterance (STRICT), each landmark's name among them: no "main", "navigation" or "region" anywhere. |
| L4 VoiceOver iOS | Every stop after Back, whole. **Not compiled, not run.** |
| L4 VoiceOver web (Chromium only) | Every stop from the title to the last text, the way into and out of each landmark included. **Not recorded:** section 6.1. |

### 6.1 What is not run yet

- **iOS.** `S07LandmarksRegionsUITests.swift` was written on a machine whose
  Xcode could not be used. It has not been compiled. What it expects comes from
  I16's test and the earlier probes.
- **VoiceOver on the web.** The walk and its judge
  (`web_tests/vo/s07_vo_walks.js`) have been run on made-up speech only
  (`tool/test_voiceover_web_s07.py`). "navigation" was heard on other pages
  (I15). What VoiceOver says of the other landmarks here ("end of banner",
  "main",
  "complementary", "content information", "Opening hours region", "Suggest a
  book form", and the way out of each) is a guess, listed as `NOT_HEARD` in
  that file. The first recording is to put what was heard in its place. There
  is no transcript, and no claim about it is made anywhere.

## 7. What the build found (Flutter 3.47.5)

The probe is in [evidence/probes/s07](../evidence/probes/s07/README.md).

- **Six roles, six landmarks** in Chromium (p01 to p10, p16), with the label as
  the name. A region or a form with no name is none.
- **A banner without a role.** A container with the header flag round the app
  bar is one (q01 to q05, q45), and it costs nothing on Android: TalkBack, sent to
  each named node, reads the page word for word as without it (q45, q46). The first draft of
  this spec said that Flutter has no banner; it had looked at the roles only.
- **The same flag on a title makes a banner nobody asked for** where the title
  holds more than text, and the title is then no heading (q18, q25, q27, q28,
  q31, q34, q36; [FL-902](../flutter-limitations.md#fl-902)). In an open
  `SliverAppBar.large` or `.medium` a plain text title is no heading either
  (q29, q47).
- **`explicitChildNodes` is needed.** A section that holds only texts, such as
  the foot, gives them to the landmark as its name without it, and is empty
  (p21, p25).
- **No name by the visible heading.** HTML has `aria-labelledby`.
  `SemanticsProperties` has no property for that (source read): `label:` takes
  words, so the words are written twice in the code.
- **Two pages with a main landmark each**, one pushed over the other, raise no
  error in any frame of the change.
- **The date picker in input mode and the time picker hold a `Form`**, a `<form>`
  with no name, so no landmark (q40, q42, q43).
- **`Form` on the web** is a real `<form>`, unlike `AutofillGroup`
  ([FL-600](../flutter-limitations.md#fl-600)). Enter in its only field does not
  load the page again, as the same form in plain HTML does (p11, r16; the web
  spec): the web engine stops the browser's own Enter in a one-line field. With
  two fields and no submit button plain HTML loads nothing either, so
  `good-form` and `bad-form-no-name` cannot show the difference.
- **Flutter's check of landmarks inside landmarks knows five roles**: main,
  navigation, complementary, content info and region. It lets a main,
  complementary or content info landmark pass inside a form or a banner
  ([FL-019](../flutter-limitations.md#fl-019)).
- **A level does not mend a title that holds a control.** The control is then
  inside the heading, or is the heading and no button (q21, q51, r07). A plain
  text with a level, and the control in `actions` or `trailing`, has neither
  fault (r01, r02; [FL-902](../flutter-limitations.md#fl-902)).

**Not done yet.** iOS and VoiceOver on the web (section 6.1). Any browser but
Chromium. Jumping by landmark with a screen reader's own commands, on any
platform: what is claimed on the web is that the landmarks are in the tree.
What a `<form>` inside a `<form>` is to a screen reader (probe p13, r15).

## 8. Decisions

The builder's, for the principal and the owner to confirm:

- All three platforms are proposed as limitations (section 2), Android with a
  question.
- **The banner rests on an engine comment.** The property and the use are
  documented: the API says that `header` marks a subtree as a header, "typically
  the top element of a page or section", and an app bar is that. The result on
  the web is not: neither that page, nor `SemanticsFlag.isHeader` in `dart:ui`,
  nor Flutter's page "Web accessibility" says banner or `<header>`. Two comments
  in the web engine do: `isHeader` is there for a container of widgets that
  introduce a page, and `header.dart` names the banner role
  ([FL-900](../flutter-limitations.md#fl-900)). The build proposes
  to keep it in the examples: it is one documented flag with no web-only branch,
  it was measured to change nothing on Android, and a test fails if the banner
  goes. Without it, R1 and R2 are not met on the web.
- A landmark that is there once has no name: on a phone its name would be one
  more stop ([FL-320](../flutter-limitations.md#fl-320)), and the APG asks for
  none.
- No WCAG failure is claimed for a bad example. I16 claims 1.3.1 for its
  trail without a landmark; here every section has a heading or is a row of
  buttons or a line of text.
- The `Form` widget is the bad example for a form with no name, because it is
  what an app has without knowing. The widget is not wrong for validation: the
  doc says what to put round it.

## 9. Custom solutions

None. Every example is a documented role or flag on a container, round Flutter's
own widgets
([custom-solutions.md](../custom-solutions.md#s07-landmarks-and-regions)).
