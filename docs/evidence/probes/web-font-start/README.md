# The web app's start waits for a font from the network

Measured on 2026-12-27 in headless Chromium, Flutter 3.47.5, a release build
of this app served from the Mac. Each run opened
`/#/t/C06/bad-cupertino-expansion-tile` in a fresh browser context
(`probe.mjs.txt`: `node probe.mjs <worktree with build/web> <folder for
screenshots>`). `results.txt` is its output, one run each.

| The font server, fonts.gstatic.com | What happened |
| --- | --- |
| Answers as usual | Open in 0.6 seconds |
| Answers after 6 seconds | Open in 6.9 seconds |
| Never answers | Not open after 20 seconds. Nothing on the page but "Enable accessibility" |
| Refuses, or answers 404 | Open in 0.5 seconds, with no text drawn (`font-refused.png`). The headings are in the accessibility tree |

Why: the app bundles no font family named Roboto, so the engine downloads
one, and waits for it before the app starts. The wait has no time limit
(`loadAssetFonts` in the web SDK's `lib/_engine/engine/canvaskit/fonts.dart`).

CanvasKit comes from www.gstatic.com as well. With that refused the app did
not open either.

This is the state in which V01's and V06's web runs, and one C06 test, were
found when an example did not open. That the font server was slow at those
moments was not seen.

Not tried: a Roboto of the app's own in `pubspec.yaml`, which the same source
says is used in place of the download; a build with
`--no-web-resources-cdn`; WebKit.
