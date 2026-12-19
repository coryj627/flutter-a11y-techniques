# F05: what VoiceOver said in Chromium as the second step opened

Copied by hand from the Retried section of `docs/evidence/F05/voiceover-web.md`
as `python3 tool/evidence.py F05 --only web,voiceover-web` wrote it on
2026-12-19, the first recording after the web walk began reading
Guidepup's log right after every action (Codex, F05 round 1). That run's
Result was FAIL on these attempts; the next recording, which replaced the
transcript, passed with none of them. Read in full before it was copied:
it holds only the app's speech. These are the only recordings of the
forms that `EXPECTED` in `web_tests/vo/f05_vo_walks.js` allows on the
`opened` rows in Chromium besides "Back button".

## `good-steps-opened` (chromium)

| Attempt | Verdict then | Spoken |
| --- | --- | --- |
| 1 | wrong | [logged] group / Back button / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (wrong: "group" is in none of ["Back button"]) |
| 2 | wrong | [logged] empty group / Back Back / Back / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (wrong: "empty group" is in none of ["Back button"]) |
| 3 | right | [logged] Back button / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (right: as expected) |

## `bad-asks-again-opened` (chromium)

| Attempt | Verdict then | Spoken |
| --- | --- | --- |
| 1 | wrong | [logged] group / Back button / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (wrong: "group" is in none of ["Back button"]) |
| 2 | wrong | [logged] group / Back button / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (wrong: "group" is in none of ["Back button"]) |
| 3 | right | [logged] Back button / You are currently on a button. To click this button, press Control-Option-Space. [checked: (none); value: ""; focus: Back; count: (no count)] (right: as expected) |
