# F13 web VoiceOver, first recording (2026-12-18): the popup picker's rows

Copied from `docs/evidence/F13/voiceover-web.md` as `python3 tool/voiceover_web.py F13` wrote it in the
first recording (the walk then had `adjusted`, Up passed to the page, and `closed`, Escape passed to
the page, rows), which later recordings replaced. The rows of `good-popup-picker` only, unchanged;
the expected speech in their reasons is that walk's, not today's. Read for anything not from the app
before commit.

- Date: 2026-12-18
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: DOM focus is put on Pay, the button after the control, and VoiceOver's cursor moved back one element onto the control (`control`), the one way that reaches all five, since a DropdownMenu with selectOnly has no element the browser can focus (FL-642). Then VoiceOver's own activation (VO-Space, `opened`); in a DropdownButton's menu Down and Enter, passed to the page (`moved`, `chosen`); in the popup, VoiceOver's next move (`picker`); on a picker's slider Up, passed to the page (`adjusted`); Escape in the popup (`closed`). Each row is judged by whole utterances; a row where nothing was heard is followed by a move of VoiceOver's cursor that must give fresh speech. Every speech capture reads VoiceOver's last phrase every 50 ms. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

| Example | Spoken, in order |
| --- | --- |
| `good-popup-picker-control` | Payment type Card button / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Card button"]) |
| `good-popup-picker-opened` | Payment type / You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected []) |
| `good-popup-picker-picker` | Payment type group / You are currently in a group. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected ["Card slider"]) |
| `good-popup-picker-adjusted` | (nothing new) [(no status); menu: 0; slider: 1; focus on outside; capture live: "Payment type group"] (wrong: expected ["Transfer"]) |
| `good-popup-picker-closed` | Payment type Card / Payment type Card button group / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Transfer button"]) |

## Retried

### `good-popup-picker-control` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Payment type Card button / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Card button"]) |
| 2 | wrong | Payment type Card button / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Card button"]) |
| 3 | wrong | Payment type Card button / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Card button"]) |

### `good-popup-picker-opened` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Payment type / You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected []) |
| 2 | wrong | Payment type / You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected []) |
| 3 | wrong | Payment type / You are currently on a group, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected []) |

### `good-popup-picker-picker` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Payment type group / You are currently in a group. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected ["Card slider"]) |
| 2 | wrong | Payment type group / You are currently in a group. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected ["Card slider"]) |
| 3 | wrong | Payment type group / You are currently in a group. [(no status); menu: 0; slider: 1; focus on outside] (wrong: expected ["Card slider"]) |

### `good-popup-picker-adjusted` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | (nothing new) [(no status); menu: 0; slider: 1; focus on outside; capture live: "Payment type group"] (wrong: expected ["Transfer"]) |
| 2 | wrong | (nothing new) [(no status); menu: 0; slider: 1; focus on outside; capture live: "Payment type group"] (wrong: expected ["Transfer"]) |
| 3 | wrong | (nothing new) [(no status); menu: 0; slider: 1; focus on outside; capture live: "Payment type group"] (wrong: expected ["Transfer"]) |

### `good-popup-picker-closed` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | wrong | Payment type Card / Payment type Card button group / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Transfer button"]) |
| 2 | wrong | Payment type Card / Payment type Card button group / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Transfer button"]) |
| 3 | wrong | Payment type Card / Payment type Card button group / You are currently on a button. To click this button, press Control-Option-Space. [Paying by: Card; menu: 0; slider: 0; focus on control] (wrong: expected ["Payment type Transfer button"]) |

### `good-popup-picker` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete (aborted) | Error: good-popup-picker: Up stepped the picker |
| 2 | incomplete (aborted) | Error: good-popup-picker: Up stepped the picker |
| 3 | incomplete (aborted) | Error: good-popup-picker: Up stepped the picker |
