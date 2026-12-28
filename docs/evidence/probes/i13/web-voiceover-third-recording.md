# I13 web VoiceOver, third recording (2026-12-25): it failed

Copied from `docs/evidence/I13/voiceover-web.md` as `python3 tool/voiceover_web.py I13` wrote it in
the third recording, everything from the date on unchanged; the next recording writes that file
again. It is the first with the shared wait before each command (`web_tests/vo/speech_end.js`). The
verdicts are those of the judge of that time. Five examples passed. In `bad-focus-lost` it called
wrong:

- `step`, attempt 1: "Back and 1 more item and 1 more item group" first, VoiceOver at the top of the
  page, on what is round Back. Allowed there since, in these words, and the attempt is right: the new
  place was heard.
- `before`, attempt 3: only the button's tooltip and the hint for a button were heard; in attempts 1
  and 2 the button's own words came first. Incomplete since.

`step`, attempt 2, was incomplete, and is: the new place was not heard.

The attempts of `bad-focus-lost` that "stopped on an error not recorded here" stopped at the end, on
the row that was not right. Attempt 1 of `bad-drag-only` stopped before its walk: Playwright's own
record of it says "locator.focus: Timeout 10000ms exceeded", on Back. Its tooltip was shown, and
while it is, Back's name is "Back Back" and not the "Back" that the walk looked for; a web test shows
both, without VoiceOver. The walk finds it by either name since. Read for anything not from the app
before commit.

- Date: 2026-12-25
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: the trail that is chosen, Lake loop, is given DOM focus on its radio button (`radio`), then a move button is (`button`; in `bad-focus-lost` another trail's button before it, `before`), and VoiceOver's cursor follows; then the pointer is moved to the corner of the page, so that no button's tooltip opens under it, and the button is activated with VoiceOver's own command (VO-Space), and the status line, the trails' order on the screen and the name of the element with DOM focus are read in one browser call (`step`). In `bad-actions-only` and `bad-drag-only`, which have no control, DOM focus is put on Back and VO-Right goes from there to the status line (`walk`). Before each command the walk waits for VoiceOver's hint on the stop before, or for a limit made from the length of what it said, and so once more after the last. A walk on which nothing was heard on three moves in a row ends there, incomplete, as does one whose end was not heard in 18 moves and the wait after them. VoiceOver's last phrase is read every 50 ms from the first action to the end. The page speech of a row must be what the row expects, in order, each phrase once. In `bad-focus-lost`'s `step` the order is free, and what counts is the page's state, the new place, and where VoiceOver ends: on the button that DOM focus went to, or at the top of the page; an attempt in which the new place was not heard is incomplete. A row is judged when its listening ends, silence included; what is said after that is marked `later`, and never makes the row right. VoiceOver's hints are shown and are no speech of a row: one on which only a hint was heard, late or not, is incomplete, as is one on which nothing was heard after a hint that it would give too, and after the row's own words, late or not, a hint that names a role the row does not have is wrong. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

Result: FAIL (1 failed; 1 flaky; 4 passed (5.7m))

## chromium

| Example | Spoken, in order |
| --- | --- |
| `good-material-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (right: as expected) |
| `good-material-button` | Move Lake loop down button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `good-material-step` | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| `good-cupertino-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (right: as expected) |
| `good-cupertino-button` | Move Lake loop down button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `good-cupertino-step` | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| `good-widgets-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (right: as expected) |
| `good-widgets-button` | Move Lake loop to Saturday button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `good-widgets-step` | Move Lake loop to Ideas / Lake loop is now in Saturday [Lake loop is now in Saturday; order Mill path, Fern walk | Ridge way, Lake loop; focus on Move Lake loop to Ideas] (right: as expected) |
| `bad-actions-only-walk` | from Back, which has DOM focus: heading level 1 Reorderable list as it comes / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Bad example for Drag and drop alternatives. Material. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Defect: Someone who cannot drag finds no button and no key that moves a trail. On Android and iOS a screen reader is offered the list's own actions; on the web nothing is, so there this is the same as the two lists with a drag handle and nothing else. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / heading level 2 Example / You are currently on a heading level 2, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Put the trails in the order you will walk them. On a phone, hold a trail and then drag it; on a computer, drag it by its handle. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Lake loop / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Mill path / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Fern walk / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Ridge way / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Nothing moved yet / later: You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `bad-drag-only-walk` | from Back, which has DOM focus: heading level 1 Two lists with a drag handle and nothing else / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Bad example for Drag and drop alternatives. Widgets layer. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Defect: Nobody can move a trail to the other list without dragging it: there is no button, no key, and nothing for a screen reader. On the web the reorderable list as it comes is the same. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / heading level 2 Example / You are currently on a heading level 2, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Plan your Saturday. Drag a trail to the other list by its handle. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / heading level 3 Ideas / You are currently on a heading level 3, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Lake loop / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Mill path / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Fern walk / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / heading level 3 Saturday / You are currently on a heading level 3, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Ridge way / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Nothing moved yet / later: You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `bad-focus-lost-before` | Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. (wrong: not heard: ^Move Lake loop down button(?: Lake loop group)?$) |
| `bad-focus-lost-button` | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| `bad-focus-lost-step` | Move Lake loop down button Lake loop group / Fern walk is now 2 of 4 / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (right: focus is on another trail's button; VoiceOver said the new place, and ended on "Move Lake loop down") |

## Retried

### `bad-drag-only` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |

### `bad-focus-lost-before` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop down button Lake loop group / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Lake loop down button Lake loop group / Move Lake loop down / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | wrong | Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. (wrong: not heard: ^Move Lake loop down button(?: Lake loop group)?$) |

### `bad-focus-lost-button` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |

### `bad-focus-lost-step` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Back and 1 more item and 1 more item group / Fern walk is now 2 of 4 / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (wrong: "Back and 1 more item and 1 more item group" may not be heard here) |
| 2 | incomplete | Move Lake loop down button Lake loop group / Back / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (incomplete: VoiceOver ended on "Move Lake loop down", and the new place was not heard) |
| 3 | right | Move Lake loop down button Lake loop group / Fern walk is now 2 of 4 / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (right: focus is on another trail's button; VoiceOver said the new place, and ended on "Move Lake loop down") |

### `bad-focus-lost` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
