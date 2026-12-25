# I07 web VoiceOver, second recording (2026-12-25): it failed

Copied from `docs/evidence/I07/voiceover-web.md` as `python3 tool/voiceover_web.py I07` wrote it in the
second recording, everything from the date on unchanged; the next recording replaces that file. In four
attempts, of `good-material`, `bad-stuck-step` and `bad-next-value`, only VoiceOver's hint was heard at
the start, not the slider's words, and `bad-next-value` failed for it. The walk then gave the slider
focus once VoiceOver's last phrase had not changed for two seconds after the click; it waits for
VoiceOver's hint, or a limit, before each command since (`web_tests/vo/speech_end.js`). The attempt that
"failed before the walk ended" is another matter: "VoiceOver cannot be started". Read for anything not
from the app before commit.

- Date: 2026-12-25
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: the setting is given DOM focus, which VoiceOver's cursor follows (the slider's input; in bad-no-adjust, which has nothing to focus, the button after it); on a slider, where DOM focus is, read in one browser call (the input loses it when VoiceOver's pointer events disable it, FL-127: the change's record says so and focus is given again), the Right arrow, and the change count, the slider's aria-valuetext and whether the key arrived at the slider read in one browser call (a key that did not arrive makes the change incomplete); a reading of the slider's old value for giving focus again is marked '[focus given again]' and is never the change's speech, and bad-stuck-step's change is then judged by its state alone; one move back with VO-Left; then VO-Right moves to the change count. VoiceOver's last phrase is read all through the walk (web_tests/vo/listener.js), and belongs to the row whose focus, key or move had begun when the read began. A hint of the row before heard first is marked '[row before]' and not judged. A phrase that came after a row's closing read is marked '[late]' and judged with that row, which it can make worse and never complete. Every phrase of every capture is judged whole against the forms of its place (FORMS in web_tests/vo/i07_vo_walks.js), nothing taken out first, and every reading against STATE there. The move back is the change's liveness: it must read the page as measured, not only a hint or a notification, or the change is incomplete. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

Result: FAIL (1 failed; 2 flaky; 2 passed (4.9m))

## chromium

| Example | Spoken, in order |
| --- | --- |
| `good-material-start` | Medium slider Text size group / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (right: the start: "Medium slider Text size group") |
| `good-material-change` | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |
| `good-material-back` | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| `good-material-moves` | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / You are currently on a group.; move 3: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |
| `good-cupertino-start` | Medium slider Text size group / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (right: the start: "Medium slider Text size group") |
| `good-cupertino-change` | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |
| `good-cupertino-back` | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| `good-cupertino-moves` | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Smaller button / You are currently on a button. To click this button, press Control-Option-Space.; move 4: Larger button / You are currently on a button. To click this button, press Control-Option-Space.; move 5: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |
| `bad-stuck-step-start` | Medium slider Text size group / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (right: the start: "Medium slider Text size group") |
| `bad-stuck-step-change` | [focus given again] Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 0, value "Medium" (right: the change, by its state alone: the key arrived, Changes: 0, value "Medium"; focus had been given again, so speech after the key was not shown) |
| `bad-stuck-step-back` | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| `bad-stuck-step-moves` | move 1: Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Changes: 0 / You are currently on a selectable text. (right: each move read its place as measured) |
| `bad-no-adjust-start` | Smaller button group / You are currently on a button. To click this button, press Control-Option-Space. (right: the start: "Smaller button group") |
| `bad-no-adjust-back` | Text size Medium / You are currently on a selectable text. (right: the move back: "Text size Medium") |
| `bad-no-adjust-moves` | move 1: Smaller button / You are currently on a button. To click this button, press Control-Option-Space.; move 2: Larger button / You are currently on a button. To click this button, press Control-Option-Space.; move 3: Changes: 0 / You are currently on a selectable text. (right: each move read its place as measured) |
| `bad-next-value-start` | You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (incomplete: the start: only VoiceOver's hint was heard, record again) |
| `bad-next-value-change` | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |
| `bad-next-value-back` | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| `bad-next-value-moves` | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Smaller button / You are currently on a button. To click this button, press Control-Option-Space.; move 4: Larger button / You are currently on a button. To click this button, press Control-Option-Space.; move 5: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |

## Retried

### `good-material-start` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete | You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (incomplete: the start: only VoiceOver's hint was heard, record again) |
| 2 | right | Medium slider Text size group / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (right: the start: "Medium slider Text size group") |

### `good-material-change` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |
| 2 | right | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |

### `good-material-back` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| 2 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |

### `good-material-moves` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |
| 2 | right | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / You are currently on a group.; move 3: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |

### `bad-stuck-step-start` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete | You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (incomplete: the start: only VoiceOver's hint was heard, record again) |
| 2 | right | Medium slider Text size group / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (right: the start: "Medium slider Text size group") |

### `bad-stuck-step-change` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | [focus given again] Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 0, value "Medium" (right: the change, by its state alone: the key arrived, Changes: 0, value "Medium"; focus had been given again, so speech after the key was not shown) |
| 2 | right | [focus given again] Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 0, value "Medium" (right: the change, by its state alone: the key arrived, Changes: 0, value "Medium"; focus had been given again, so speech after the key was not shown) |

### `bad-stuck-step-back` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| 2 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |

### `bad-stuck-step-moves` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | move 1: Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / You are currently on a group.; move 3: Changes: 0 / You are currently on a selectable text. (right: each move read its place as measured) |
| 2 | right | move 1: Medium slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Changes: 0 / You are currently on a selectable text. (right: each move read its place as measured) |

### `bad-next-value-start` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | incomplete | You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (incomplete: the start: only VoiceOver's hint was heard, record again) |
| 3 | incomplete | You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow. (incomplete: the start: only VoiceOver's hint was heard, record again) |

### `bad-next-value-change` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Large / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large") |
| 3 | right | Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; DOM focus had left the slider (FL-127); given again: on the slider at the key; the key arrived; then Changes: 1, value "Large" (right: the change: "Large slider") |

### `bad-next-value-back` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |
| 3 | right | Text size group / You are currently on a group. (right: the move back: "Text size group") |

### `bad-next-value-moves` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 1 | right | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Smaller button / You are currently on a button. To click this button, press Control-Option-Space.; move 4: Larger button / You are currently on a button. To click this button, press Control-Option-Space.; move 5: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |
| 3 | right | move 1: Large slider / You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.; move 2: end of Text size group / [late] You are currently on a group.; move 3: Smaller button / You are currently on a button. To click this button, press Control-Option-Space.; move 4: Larger button / You are currently on a button. To click this button, press Control-Option-Space.; move 5: Changes: 1 / You are currently on a selectable text. (right: each move read its place as measured) |

### `bad-next-value` (chromium)

| Attempt | Verdict | Spoken |
| --- | --- | --- |
| 2 | incomplete (aborted) | a step failed before the walk ended |
