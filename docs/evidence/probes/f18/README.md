# F18 Rating control: probe (Flutter 3.47.5, 2026-12-18)

What Flutter's own widgets give a star rating that can be set, before the
examples were written. Flutter has no rating widget: no class in
`packages/flutter/lib/src` is one (FL-690).

The probe app (`probe.dart.txt`, run as `lib/probe.dart`) has nine
fixtures, each between a "Before rNN" and an "After rNN" button, each at 3
of 5 stars, with its value printed as "rNN value: N":

| Fixture | What it is |
| --- | --- |
| r01 | Material `Slider`, 0 to 5, `divisions: 5`, `semanticFormatterCallback` "3 of 5 stars", merged with the text "r01 Rating" |
| r02 | r01 with no `semanticFormatterCallback` |
| r03 | `CupertinoSlider`, 0 to 5, `divisions: 5`, merged with its text (it has no formatter) |
| r04 | `RadioGroup` round the text and five `Radio`s, each merged with "N star(s)" |
| r05 | r04 with `CupertinoRadio` |
| r06 | Five `IconButton`s, `isSelected` on stars 1 to the rating |
| r07 | Five `IconButton`s, named by their tooltips, no state |
| r08 | `SegmentedButton`, segments "1" to "5" with tooltips "N stars" (F17's widget; probe only) |
| r09 | r01's slider with no text |

On the web two plain-HTML controls were added by the probe spec: h01, an
`<input type="range">` with a `<label>` and `aria-valuetext`; h02, the
APG rating radio group's shape.

## Files

| File | What |
| --- | --- |
| `widget-test.txt` | `probe_test.dart.txt`: each fixture's semantics, and the keys (Tab, the arrows, Home, End), in widget tests as Android and as iOS |
| `web.txt` | `f18_probe.spec.js.txt` with `f18probe.config.js.txt`, Chromium: elements, Chromium's accessibility tree, keys |
| `android-tree.txt` | `ProbeF18Test.kt.txt` `tree()`, run by `probe_android.py.txt`: nodes, the scroll-forward action, ACTION_CLICK on "4 stars" |
| `android-talkback.md`, `android-talkback-markers.txt` | `ProbeF18Test.kt.txt` `talkBack()`: TalkBack 17 on each node, after the scroll-forward action, after ACTION_CLICK |
| `ios.txt` | `ProbeF18UITests.swift.txt`, run by `ios_probe.sh.txt`: elements, a tap on "4 stars"; VoiceOver moving from "Before" with `moveForward()`, `swipeUp()` on an adjustable element, `doubleTap()` on "4 stars" |

## Results

| Fixture | Widget tests | Web (Chromium) | Android | iOS (VoiceOver) |
| --- | --- | --- | --- | --- |
| r01 slider, formatter | value "3 of 5 stars", increase "4 of 5 stars"; arrows a star; Home, End nothing | slider with no name (FL-028), `aria-valuetext` "3 of 5 stars", stand-ins 0, 1, 2 (FL-125); arrows work; Home, End one step | `SeekBar` "3 of 5 stars, r01 Rating", no RangeInfo; TalkBack "3 of 5 stars, / 3 of 5 stars, / / r01 Rating / Slider" | "r01 Rating 3 of 5 stars adjustable …"; after `swipeUp()` "4 of 5 stars" |
| r02 slider, no formatter | "60%" | `aria-valuetext` "60%" | "60%, r02 Rating" | "r02 Rating 60% …"; after `swipeUp()` "80%" |
| r03 `CupertinoSlider` | "60%"; no focus; keys nothing (FL-120) | "60%"; Tab skips it | "60%, r03 Rating" | "r03 Rating 60% …", "80%" (FL-691) |
| r04 `RadioGroup` + `Radio` | radio group named; checked state; Tab to the checked one; arrows move and check | `radiogroup` "r04 Rating", radios with `aria-checked`, the others `aria-description` "Not selected" (FL-047); arrows; Tab out to After | `RadioGroup` "r04 Rating", five `RadioButton`s, one checked; TalkBack "checked. / 3 stars / Radio button", no state on the others (FL-045); nothing said after ACTION_CLICK | "r04 Rating", "selected 3 stars Button", "4 stars Button Not selected"; after `doubleTap()` value 4 |
| r05 `CupertinoRadio` | as r04 | as r04 | as r04 | as r04; after `doubleTap()` value stayed 3 |
| r06 `IconButton(isSelected:)` 1 to rating | buttons 1 to 3 selected | `aria-current="true"` on 1 to 3 | "selected. 1 star. Button" … "4 stars. Button" | "selected 1 star Button" … — three "selected" buttons, which is not a value |
| r07 `IconButton`s, no state | no state; five Tab stops; arrows move focus only | five buttons, no state | five `Button`s, no state; "3 stars. Button" | "3 stars Button", before and after a double tap |
| r08 `SegmentedButton` | label "N", tooltip "N stars", in a mutually exclusive group | button "3 stars 3" with `aria-current` | "selected. / 3 / Button. 3 stars" | "selected 3 3 stars Button" |
| r09 slider, no text | no label | no name | "3 of 5 stars / 3 of 5 stars / Slider" | not reached (the probe stopped at r08, below) |
| r10 slider, formatter `''` (round 2) | value "" either side | stand-in range 1 to 1, `aria-valuetext` "", accessible value "1" (FL-125); arrows move it (`r10-empty-formatter-web.txt`) | measured in the F18 tests | measured in the F18 tests |
| h01 plain range input | — | slider "Rating", `aria-valuetext` | — | — |
| h02 plain radio group | — | `radiogroup` "Rating", radios checked, arrows | — | — |

The iOS VoiceOver probe stopped at r08: a `doubleTap()` looked for an
element labelled "4 stars", and r08's is "4\n4 stars". The iOS tree lines
for the sliders and the radio rows list only a full-screen element: the
probe found them by position between Before and After, which did not
work there; the F18 iOS tests find them by identifier.

What was chosen from this: `good-slider` (r01) and `good-radio` (r04 with
`RadioListTile`, as F08 `good-group`) as the good examples; r02 as
`bad-percent`, r09 as `bad-unlabelled`, r07 as `bad-no-value` in round 1. Codex's
round 1 review found r07 carried three defects (no group name, arrows that
move focus only, no state), and round 2 rebuilt `bad-no-value` as r10, the
slider with an empty value, which keeps the name and the keys. r03 and
r05 are why there is no Cupertino example (FL-691, FL-120). r06 was not
built: three "selected" buttons do not say which one is the rating. r08
is F17's widget.
