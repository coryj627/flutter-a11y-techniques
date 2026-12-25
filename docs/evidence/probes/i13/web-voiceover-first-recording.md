# I13 web VoiceOver, first recording (2026-12-25): it failed

Copied from `docs/evidence/I13/voiceover-web.md` as `python3 tool/voiceover_web.py I13` wrote it in
the first recording, everything from the date on unchanged; the next recording writes that file again.
Two things were not yet allowed by the walk's judge, and this is the evidence for both:

- In all three good examples, VoiceOver's hint on the chosen radio button: "You are currently on a
  selected radio button, 1 of 4."
- In `bad-focus-lost-step`, in two of three attempts, "Back" and "Back Move buttons in the rows that
  move": VoiceOver's cursor at the top of the page after the move, with the status line not heard.

Every walk that "stopped on an error not recorded here" stopped at the end, on the wrong row shown
above it, but one: attempt 2 of `good-widgets` ended before its page was opened, since VoiceOver could
not be started, and so has no rows. Read for anything not from the app before commit.

- Date: 2026-12-25
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: the trail that is chosen, Lake loop, is given DOM focus on its radio button (`radio`), then a move button is (`button`; in `bad-focus-lost` another trail's button before it, `before`), and VoiceOver's cursor follows; then the pointer is moved to the corner of the page, so that no button's tooltip opens under it, and the button is activated with VoiceOver's own command (VO-Space), and the status line, the trails' order on the screen and the name of the element with DOM focus are read in one browser call (`step`). In `bad-actions-only` and `bad-drag-only`, which have no control, DOM focus is put on Back and VO-Right goes from there to the status line (`walk`). VoiceOver's last phrase is read every 50 ms from the first action to the end. The page speech of a row must be what the row expects, in order, each phrase once. A row is judged when its listening ends, silence included; what is said after that is marked `later`, and can make the row worse but never better. VoiceOver's hints are shown and are no speech of a row; after the row's own words, or late, one that names a role the row does not have is wrong. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

Result: FAIL (3 failed; 1 flaky; 2 passed (8.5m))

## chromium

| Example | Spoken, in order |
| --- | --- |
| `good-material-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| `good-material-button` | Move Lake loop down button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `good-material-step` | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| `good-cupertino-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| `good-cupertino-button` | Move Lake loop down button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| `good-cupertino-step` | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| `good-widgets-radio` | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| `good-widgets-button` | Move Lake loop to Saturday button / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| `good-widgets-step` | Move Lake loop to Ideas / Lake loop is now in Saturday [Lake loop is now in Saturday; order Mill path, Fern walk | Ridge way, Lake loop; focus on Move Lake loop to Ideas] (right: as expected) |
| `bad-actions-only-walk` | from Back, which has DOM focus: heading level 1 Reorderable list as it comes / Bad example for Drag and drop alternatives. Material. / Defect: Someone who cannot drag finds no button and no key that moves a trail. On Android and iOS a screen reader is offered the list's own actions; on the web nothing is, so there this is the same as the two lists with a drag handle and nothing else. / heading level 2 Example / Put the trails in the order you will walk them. On a phone, hold a trail and then drag it; on a computer, drag it by its handle. / Lake loop / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Mill path / Fern walk / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Ridge way / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Nothing moved yet / later: You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `bad-drag-only-walk` | from Back, which has DOM focus: heading level 1 Two lists with a drag handle and nothing else / Bad example for Drag and drop alternatives. Widgets layer. / Defect: Nobody can move a trail to the other list without dragging it: there is no button, no key, and nothing for a screen reader. On the web the reorderable list as it comes is the same. / heading level 2 Example / Plan your Saturday. Drag a trail to the other list by its handle. / heading level 3 Ideas / Lake loop / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Mill path / Fern walk / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / heading level 3 Saturday / Ridge way / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. / Nothing moved yet / later: You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| `bad-focus-lost-before` | Move Lake loop down button Lake loop group / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| `bad-focus-lost-button` | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| `bad-focus-lost-step` | Move Lake loop down button Lake loop group / Fern walk is now 2 of 4 / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (right: as expected) |

## Retried

### `good-material-radio` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| 2 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| 3 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |

### `good-material-button` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop down button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Lake loop down button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | right | Move Lake loop down button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |

### `good-material-step` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| 2 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| 3 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |

### `good-material` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |

### `good-cupertino-radio` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| 2 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| 3 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |

### `good-cupertino-button` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop down button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Lake loop down button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. (right: as expected) |
| 3 | right | Move Lake loop down button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |

### `good-cupertino-step` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| 2 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |
| 3 | right | Lake loop is now 2 of 4 [Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down] (right: as expected) |

### `good-cupertino` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |

### `good-widgets-radio` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |
| 3 | wrong | Lake loop selected radio button, 1 of 4 Trail to move radio group / later: You are currently on a selected radio button, 1 of 4. (wrong: "radio button 1 of 4" may not be heard here, after the capture) |

### `good-widgets-button` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop to Saturday button group / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | right | Move Lake loop to Saturday button / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |

### `good-widgets-step` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop to Ideas / Lake loop is now in Saturday [Lake loop is now in Saturday; order Mill path, Fern walk | Ridge way, Lake loop; focus on Move Lake loop to Ideas] (right: as expected) |
| 3 | right | Move Lake loop to Ideas / Lake loop is now in Saturday [Lake loop is now in Saturday; order Mill path, Fern walk | Ridge way, Lake loop; focus on Move Lake loop to Ideas] (right: as expected) |

### `good-widgets` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |

### `bad-focus-lost-before` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Lake loop down button Lake loop group / Move Lake loop down / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Lake loop down button Lake loop group / Move Lake loop down / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | right | Move Lake loop down button Lake loop group / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |

### `bad-focus-lost-button` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 2 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |
| 3 | right | Move Fern walk up button Fern walk group / Move Fern walk up / later: You are currently on a button. To click this button, press Control-Option-Space. (right: as expected) |

### `bad-focus-lost-step` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Back / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (wrong: "Back" may not be heard here) |
| 2 | wrong | Back Move buttons in the rows that move / Move Lake loop down button Lake loop group / Back / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (wrong: "Back Move buttons in the rows that move" may not be heard here) |
| 3 | right | Move Lake loop down button Lake loop group / Fern walk is now 2 of 4 / Move Lake loop down / You are currently on a button. To click this button, press Control-Option-Space. [Fern walk is now 2 of 4; order Lake loop, Fern walk, Mill path, Ridge way; focus on Move Lake loop down] (right: as expected) |

### `bad-focus-lost` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
