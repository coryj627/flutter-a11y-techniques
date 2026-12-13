# C10 probe: VoiceOver's walk through a sheet on the web

Run on 2026-12-13, Flutter 3.47.5, macOS 27.2.1, VoiceOver with
Playwright's Chromium, against the app's own C10 examples (`flutter build
web`), not the fixtures of the [first probe](README.md). Four runs of a
scratch spec, under the device lock; its last form is
`voiceover_web_walk_probe.spec.js.txt` (the earlier runs differed only in
what followed the opening, as below). It was not committed as a spec.

Why: C10's web VoiceOver recordings of 2026-12-11 failed in two ways.
`bad-unnamed`'s walk sometimes heard only "Scrim" and then "Dismiss and 2
more items and 1 more item group", taken then for a group interact that
did not take. And in `bad-persistent` and once in `bad-unnamed` the walk
heard "By distance button" and then the element after "By length", with
no "By length button" between.

## Method

Each walk opened the sheet as C10's spec does: focus on Change order,
VoiceOver's own activation (VO-Space), then VO-Right. After the activation
and after each move it read VoiceOver's last phrase every 50 ms for a
second and a half (six seconds after the activation), then the item text
under VoiceOver's cursor, and Guidepup's own last spoken phrase. A
`MutationObserver` and focus listeners on the page logged what Flutter
changed in the DOM, and where DOM focus went, after each step.

| Run | Walks | After the opening |
| --- | --- | --- |
| 1 | 5 `bad-persistent`, 5 `bad-unnamed` | as C10's spec: an interact (VO-Shift-Down) where VoiceOver's hint offered one, then nine VO-Right |
| 2 | 10 `bad-persistent`, 10 `bad-unnamed` | as run 1, and another interact whenever a VO-Right said the same group's summary again |
| 3 | 8 `bad-unnamed` | where the hint offered an interact: in even walks an interact, two VO-Right, then VO-Shift-Up (stop interacting); in odd walks none; then seven VO-Right |
| 4 | 12 `bad-unnamed` | in even walks the sheet's element with `aria-label=""` (the route node of FL-740, as a Mac) lost the attribute; odd walks left it; then seven VO-Right |

## What it showed

**`bad-unnamed`: two states, decided as the sheet opens.** In all 35
walks VoiceOver's cursor was on "Scrim group" after the activation, and
DOM focus on `flutter-view` (FL-741). Then:

- In 25 walks VoiceOver's hint offered to interact with the group ("To
  interact with items in this group, press Control-Option-Shift-Down
  Arrow"). In every one of them each VO-Right said "Dismiss and 2 more
  items and 1 more item group", the sheet's summary, and the cursor's
  item stayed "Scrim group": no move reached the sheet, in up to nine
  moves. An interact before the moves, or after any of them, changed
  nothing (runs 1 to 3); stopping the interaction (VO-Shift-Up) took the
  cursor out of the web content, and VO-Right then said the page's title,
  "... web content", every time (run 3). Taking `aria-label=""` off the
  sheet's route element changed nothing either (run 4, 5 walks).
- In the other 10 VoiceOver said no such hint, and VO-Right went through
  the sheet: "Dismiss button", "heading level 2 Sort trails", "By
  distance button", "By length button", "Scrim button", "end of group",
  the cursor on each.

Which state a walk got was not under the walk's control: the same page,
the same steps, run after run (7 of 10, 5 of 8, 10 of 12 trapped). The
first state is a trap for a VoiceOver user: VO-Right announces the sheet
but never enters it. It is recorded as
[FL-743](../../../flutter-limitations.md#fl-743). The good examples, whose
dialog takes the browser's focus to the title as the sheet opens (FL-741's
workaround), start inside the sheet and were never in it in C10's
recordings.

**"By length" was not skipped.** In every walk that reached the sheet, 15
of `bad-persistent` and 10 of `bad-unnamed`, VO-Right from "By distance
button" said "By length button" and the cursor's item was "By length
button", between 320 and 460 ms after the key. DOM focus followed the
cursor onto each button (`focusin` on By distance, then By length), and
Flutter replaced the buttons' text nodes as it did; nothing else changed
in the DOM. So the skips of 2026-12-11 could not be reproduced, nor told
apart there between VoiceOver's cursor passing over the button and the
walk's reads, every 200 ms then, missing its speech. C10's spec now reads
every 50 ms and records the cursor's item after every move beside the
speech, so that a skip in a recording shows which it was. After "By
length", the next VO-Right said "end of group" in some walks and "By
length button" again in others, the cursor staying there.

A macOS notification was read during runs 3 and 4; the logs, which hold
it, are not kept.
