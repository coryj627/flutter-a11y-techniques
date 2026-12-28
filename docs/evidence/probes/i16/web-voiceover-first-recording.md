# I16 web VoiceOver, first recording (2026-12-25): it failed

Copied from `docs/evidence/I16/voiceover-web.md` as `python3 tool/voiceover_web.py I16` wrote it in the
first recording, everything from the date on unchanged; the next recording replaces that file. Every
announcement in it is right. It failed for a hint that was not yet allowed, "You are currently on a
selectable list item." on the current page, and three attempts stopped before their first row, on Back's
tooltip (`focusBack` in `web_tests/vo/i16_vo_walks.js`). Read for anything not from the app before commit.

- Date: 2026-12-25
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: On the deepest page of each example's shop, DOM focus on Back, then `voiceOver.next({ capture: false })` from stop to stop, one move a row, to the page's line of text. VoiceOver's last phrase is read over AppleScript every 50 ms from the first move to the end of the walk, whatever else the walk is doing. A row closes three seconds after its move; what is said after that is still the row's ("[late]"). Every phrase is judged whole, and with it the page the shop shows once the row has closed. A wrong phrase or reading fails for good; only an attempt cut short, or one that heard only a hint, with nothing wrong so far is made again. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

Result: FAIL (3 failed; 1 passed (14.7m))

## chromium

| Example | Spoken, in order |
| --- | --- |
| `good-material-title` | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `good-material-landmark` | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |
| `good-material-list` | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |
| `good-material-home` | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `good-material-garden` | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `good-material-current` | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |
| `good-material-list-end` | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |
| `good-material-landmark-end` | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `good-material-text` | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `good-cupertino-title` | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `good-cupertino-landmark` | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |
| `good-cupertino-list` | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |
| `good-cupertino-home` | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `good-cupertino-garden` | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `good-cupertino-current` | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |
| `good-cupertino-list-end` | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |
| `good-cupertino-landmark-end` | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `good-cupertino-text` | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-title` | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-landmark` | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-list` | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-home` | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-garden` | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-current` | Watering cans button 3 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-list-end` | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-landmark-end` | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-current-looks-only-text` | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-title` | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-list` | list 3 items / You are currently on a list, inside of web content. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-home` | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-garden` | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-current` | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |
| `bad-no-landmark-list-end` | end of list / You are currently on a list, inside of web content. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| `bad-no-landmark-text` | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

## Retried

### `good-material-title` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 3 | right | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-material-landmark` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |
| 3 | right | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |

### `good-material-list` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |
| 3 | right | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |

### `good-material-home` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| 3 | right | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |

### `good-material-garden` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| 3 | right | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |

### `good-material-current` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |
| 3 | wrong | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |

### `good-material-list-end` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |
| 3 | right | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |

### `good-material-landmark-end` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 3 | right | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-material-text` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 3 | right | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-material` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |

### `good-cupertino-title` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 2 | right | heading level 1 Watering cans / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-cupertino-landmark` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |
| 2 | right | Breadcrumb navigation / You are currently on a navigation, inside of web content. [page: Watering cans] (right: as expected) |

### `good-cupertino-list` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |
| 2 | right | list 3 items / You are currently in a list. [page: Watering cans] (right: as expected) |

### `good-cupertino-home` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| 2 | right | Home button 1 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |

### `good-cupertino-garden` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |
| 2 | right | Garden button 2 of 3 / You are currently on a button. To click this button, press Control-Option-Space. [page: Watering cans] (right: as expected) |

### `good-cupertino-current` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |
| 2 | wrong | Watering cans 3 of 3 / You are currently on a selectable list item. [page: Watering cans] (wrong: "list item." is in none of ["Watering cans 3 of 3"] or ["Watering cans"]) |

### `good-cupertino-list-end` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |
| 2 | right | end of list / You are currently on a list. To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow. [page: Watering cans] (right: as expected) |

### `good-cupertino-landmark-end` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 2 | right | end of Breadcrumb navigation / You are currently on a navigation, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-cupertino-text` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |
| 2 | right | Three cans are in stock. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Watering cans] (right: as expected) |

### `good-cupertino` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | Test timeout of 180000ms exceeded |

### `bad-no-landmark` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | Test timeout of 180000ms exceeded |
| 2 | incomplete (aborted) | stopped on an error not recorded here (it may quote speech; see the run log) |
| 3 | incomplete (aborted) | Test timeout of 180000ms exceeded |
