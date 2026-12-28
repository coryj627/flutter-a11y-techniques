# I15 web VoiceOver, second recording (2026-12-25): it passed

Copied from `docs/evidence/I15/voiceover-web.md` as `python3 tool/voiceover_web.py I15` wrote it in
the second recording, at commit 962b480f, everything from the date on unchanged; the third recording
has written that file again. The walk did not yet measure how far apart its reads of VoiceOver were, and
without that "(nothing new)" in `bad-no-current-opened` cannot be judged right. Judged again by the walk
as it is now, every other row is right (`tool/test_voiceover_web_i15.py`, `TheRecordings`). Read for
anything not from the app before commit.

- Date: 2026-12-25
- macOS: 27.2.1
- Browsers: Playwright 1.65.0 Chromium and WebKit builds (WebKit is not Safari itself)
- Guidepup: 0.40.0
- Flutter: 3.47.5
- Method: In each example's app, DOM focus on Back, then `voiceOver.next()` from stop to stop to the last one; then Orders given DOM focus (`-focused`), `voiceOver.act()` there (`-opened`), one `voiceOver.next()` (`-after`) and one `voiceOver.previous()` (`-back`). VoiceOver's last phrase is read over AppleScript every 50 ms from before the app is opened to the end of the walk, also while the page is read. Each command waits for VoiceOver's hint on the stop before, or for a limit made from the length of what it said (`web_tests/vo/speech_end.js`). Each row is a stop, listened to for three seconds after its command, or five on `-focused` and `-opened`; every phrase in it is judged whole, those said after that too ("[late]"), with what the page then shows (its text, the document's title, the element with DOM focus). On `-opened` nothing new is right too; `-back` then requires the whole phrase of the destination that is there, its state included. Where the navigation landmark is a stop of its own, Home is one move further (`-entered`); where a notification or a hint stood for Home's words, the attempt stops. A hint after a row's own words that names another role is wrong. A wrong phrase or reading fails for good; only an attempt cut short, or one that heard only a hint, with nothing wrong so far is made again. No runner retries. Every attempt of a retried walk is kept, in the Retried section, each classed by the status its record carries in a field of its own, before the speech: right, wrong, or incomplete. A capture with a macOS notification read together with page speech is spoiled, and counts as incomplete, as does an attempt that stopped before its walk was done (aborted). The run fails if any attempt is a complete capture judged wrong, even when a retry then passes; only an incomplete attempt may be rescued by a retry

Result: PASS (4 passed (4.6m))

## chromium

| Example | Spoken, in order |
| --- | --- |
| `good-navigation-bar-title` | heading level 1 Home / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-text` | Two parcels are on their way. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-action` | Track parcels button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-count` | Activations: 0 / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-home` | navigation / You are currently on a navigation, inside of web content. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-entered` | Home selected tab, group, 1 of 3 / You are currently on a selected tab, group, 1 of 3. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-orders` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-account` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `good-navigation-bar-focused` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home; focus: Orders] (right: as expected) |
| `good-navigation-bar-opened` | selected [page: Orders; title: Orders; focus: Orders] (right: as expected) |
| `good-navigation-bar-after` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3. To select this option, press Control-Option-Space. [page: Orders; title: Orders] (right: as expected) |
| `good-navigation-bar-back` | Orders selected tab, 2 of 3 / You are currently on a selected tab, group, 2 of 3. [page: Orders; title: Orders] (right: as expected) |
| `bad-order-changes-title` | heading level 1 Home / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-text` | Two parcels are on their way. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-action` | Track parcels button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-count` | Activations: 0 / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-home` | navigation / You are currently on a navigation, inside of web content. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-entered` | Home selected tab, group, 1 of 3 / You are currently on a selected tab, group, 1 of 3. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-orders` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-account` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `bad-order-changes-focused` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3. To select this option, press Control-Option-Space. [page: Home; title: Home; focus: Orders] (right: as expected) |
| `bad-order-changes-opened` | Home [page: Orders; title: Orders; focus: Home] (right: as expected) |
| `bad-order-changes-after` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3. To select this option, press Control-Option-Space. [page: Orders; title: Orders] (right: as expected) |
| `bad-order-changes-back` | Home tab, 2 of 3 / You are currently on a tab, group, 2 of 3. To select this option, press Control-Option-Space. [page: Orders; title: Orders] (right: as expected) |
| `bad-no-current-title` | heading level 1 Home / You are currently on a heading level 1, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-text` | Two parcels are on their way. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-action` | Track parcels button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-count` | Activations: 0 / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-home` | navigation / You are currently on a navigation, inside of web content. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-entered` | Home button / You are currently on a button. To click this button, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-orders` | Orders button / You are currently on a button. To click this button, press Control-Option-Space. [page: Home; title: Home] (right: as expected) |
| `bad-no-current-account` | Account button [page: Home; title: Home] (right: as expected) |
| `bad-no-current-focused` | Orders button / You are currently on a button. To click this button, press Control-Option-Space. [page: Home; title: Home; focus: Orders] (right: as expected) |
| `bad-no-current-opened` | (nothing new) [page: Orders; title: Orders; focus: Orders] (right: as expected) |
| `bad-no-current-after` | Account button / You are currently on a button. To click this button, press Control-Option-Space. [page: Orders; title: Orders] (right: as expected) |
| `bad-no-current-back` | Orders button / You are currently on a button. To click this button, press Control-Option-Space. [page: Orders; title: Orders] (right: as expected) |
| `bad-no-bypass-home` | Home selected tab, 1 of 3 / You are currently on a selected tab, group, 1 of 3, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-orders` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3, inside of web content. To select this option, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-account` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3, inside of web content. To select this option, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-title` | Home / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-text` | Two parcels are on their way. / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-action` | Track parcels button / You are currently on a button, inside of web content. To click this button, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-count` | Activations: 0 / You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home] (right: as expected) |
| `bad-no-bypass-focused` | Orders tab, 2 of 3 / You are currently on a tab, group, 2 of 3, inside of web content. To select this option, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Home; title: Home; focus: Orders] (right: as expected) |
| `bad-no-bypass-opened` | selected [page: Orders; title: Orders; focus: Orders] (right: as expected) |
| `bad-no-bypass-after` | Account tab, 3 of 3 / You are currently on a tab, group, 3 of 3, inside of web content. To select this option, press Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Orders; title: Orders] (right: as expected) |
| `bad-no-bypass-back` | Orders selected tab, 2 of 3 / You are currently on a selected tab, group, 2 of 3, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow. [page: Orders; title: Orders] (right: as expected) |
