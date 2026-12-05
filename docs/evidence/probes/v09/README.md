# V09 probe: what Flutter's animations do when a platform asks for less motion

Flutter 3.47.5. Run 2026-12-04 under the device lock: the Pixel_10a
emulator on Android 17 (`sdk_gphone16k_arm64`), the iPhone 17 simulator on
iOS 27.2, and Playwright's Chromium and WebKit builds. Every number below
is from frames over time, never one sample, and every table is printed by
`summarise.py.txt` from the raw logs in this folder.

## The probe app

`probe.dart.txt` (built as `lib/probe.dart`, never committed) holds every
fixture on one screen. Two seconds after it starts, and two seconds after
each call of `WidgetsBindingObserver.didChangeAccessibilityFeatures`, it
runs a round and logs `V09PROBE` lines:

- `flags`: `MediaQuery.disableAnimationsOf` (mq.dA), the platform's
  `AccessibilityFeatures.disableAnimations` (f.dA) and `reduceMotion`
  (f.rM), and `SemanticsBinding.instance.disableAnimations` (sem.dA), the
  value `AnimationController` reads. "told" counts the
  `didChangeAccessibilityFeatures` calls so far.
- `repeating`: for 3 s, about every 100 ms after a drawn frame, each
  repeating fixture's own pixels hashed; the count is of samples unlike
  the one before. The fixtures: `RepeatingAnimationBuilder` (rab) and the
  same with `paused: true` (rab-paused); `CircularProgressIndicator` (cpi);
  `LinearProgressIndicator` (lpi); `CupertinoActivityIndicator` (cai) and
  the same with `animating: false` (cai-off); a `CircularProgressIndicator`
  under `TickerMode(enabled: false)` (tickermode-off); an animated GIF of
  two close greys, 250 ms a frame (`make_gif.py.txt`); and a still text,
  the control, which must count 0.
- `timed`: each triggered animation from its start to its own end signal,
  in milliseconds: `AnimatedSwitcher` (300 ms), `AnimatedOpacity` (300
  ms), an `AnimationController.forward` of 300 ms with the default
  `AnimationBehavior.normal` and with `preserve`,
  `PageController.nextPage` (300 ms), a `MaterialPageRoute` push and pop
  (its `transitionDuration` is 500 ms), and an `InkWell` ripple from a
  synthesised tap, timed by its pixels (with the number of frames whose
  pixels changed).
- `loop`: a 500 ms controller looped by its own status listener (forward,
  then reverse at each end), never drawn: the number of ends in 2 s.

## How each platform was driven

- Android (`probe_android.py.txt`, log `android.txt`): the three
  animation scales read first, then cold starts with them set from the
  shell (`settings put global ...`): all 1 (baseline), each alone 0, all
  three 0; then "live", started at the baseline, all three 0 at 20 s and
  back to 1 at 44 s. The scales were put back and read again: "same as
  before: True". The Settings app's own Remove animations switch was not
  reached: the script did not find "Color and motion" on Android 17's
  accessibility page, so the switch itself was not measured; V12 measured
  that it sets all three scales to 0.
- iOS (`ios_probe.sh.txt` driving `ProbeV09UITests.swift.txt`, log
  `ios.txt`): Settings > Accessibility > Motion read first
  (`ios-motion-page-before.txt`), then cold starts with Reduce Motion off
  and on, then "live", started off, on at 20 s, off at 44 s. Reduce
  Motion was put back to off and the page read again
  (`ios-motion-page-after.txt`, the same switches). The Motion page on iOS
  27.2 has Reduce Motion, Auto-Play Animated Images, Auto-Play Video
  Previews, Auto-Play Message Effects and Prefer Non-Blinking Cursor, and
  no Dim Flashing Lights switch, so Dim Flashing Lights was not measured.
  The accessibility defaults read before and after
  (`ios-a11y-defaults-*.txt`) differ in one line: Settings wrote
  `ReduceMotionReduceSlideTransitionsPreference = 0`, a key it did not
  hold before, at its default value.
- Web (`probe_v09.spec.js.txt` with `probe_v09.config.js.txt`, log
  `web.txt`): Playwright's `emulateMedia` with `prefers-reduced-motion:
  reduce` before the page loads ("load-reduce"), with no preference
  ("load-none"), and "live" (no preference, reduce at 22 s, no preference
  at 44 s), in Chromium and WebKit. The page's own `matchMedia` matched
  each time. The load runs end at 22 s, inside their second round, which
  so has no end line and a part of its timings.

## What it found

| Question | Android 17 | iOS 27.2 | Web (both browsers) |
| --- | --- | --- | --- |
| What sets `disableAnimations` | the transition scale at 0, alone or with the others; not the animator duration scale alone, not the window scale alone | nothing: Reduce Motion sets only `reduceMotion` (FL-502) | `prefers-reduced-motion: reduce`, which sets `reduceMotion` too |
| Told while running | yes, once each way | yes, once each way | yes |
| One-shot animations with `disableAnimations` (switcher, implicit, controller `normal`, route, ripple) | 1 to 3 frames: 16 to 49 ms, the ripple none or 92 ms | unchanged with `reduceMotion`: 312 to 545 ms | 22 to 112 ms |
| `AnimationBehavior.preserve` and `PageController.nextPage` | unchanged, about 330 ms | unchanged | unchanged, about 316 to 330 ms |
| Repeating animations (rab, cpi, lpi, cai) | keep moving | keep moving | keep moving |
| `paused: true`, `animating: false`, `TickerMode(enabled: false)` | still (0) | still (0) | still (0) |
| Animated GIF | stops (0 changes) | keeps its frames (11) | stops (0) |
| Status-driven loop, ends in 2 s | 3, and 59 with `disableAnimations` | 3 | 3, and 59 (Chromium) or 71 (WebKit) with reduce |

Android's live round 2 took 12 samples in its 3 s, not 24: drawing slowed
while the scales changed; every sample still differed from the one
before. Chromium's and WebKit's live round 2 started before the flags
changed ("0000 then 1111"), so its triggered animations at the start of
the round ran at full length and its route, ripple and loop after the
change ran short.

The status-driven loop is the 2.3.1 hazard the spec records as FL-591:
`disableAnimations` shortens each forward and reverse to 5% of its
duration (source-read in `AnimationController._animateToInternal`), so a
loop built from them runs about twenty times as fast. The probe never drew
it.

## Kept from the build

- `talkback-first-walk.txt`: the first TalkBack walk's transcript, from
  which the TalkBack rows were written.
- `voiceover-ios_first_run.md`: the first iOS VoiceOver run, which failed
  only because the service returned the widgets layer's 68-character
  description line whole (the spec, section 7).
- `android_320x640.sh.txt` and `android_320x640.txt`: the Android suite at
  CI's 320 by 640 at 160 dpi, the animation scales at 0 before the run,
  with the device state read before and after.
- `ios_tree_reduce_motion.sh.txt` and `ios_tree_reduce_motion.txt`: the
  iOS tree test (`testEachExampleHasItsElements`) run twice on 2026-12-04
  after Codex's review of 9355dca, once with Reduce Motion set on before
  the run and once with it off (through `defaults` in the simulator, read
  back before each run). Each time the test read the switch as found, set
  it off for its baseline, passed, and put it back, and the setting read
  the same after; the simulator was left as found (off).

## The rounds

### Android 17 emulator (android.txt)

| Run, round | told | flags (mq.dA f.dA f.rM sem.dA) | samples | rab | rab-paused | cpi | lpi | cai | cai-off | tickermode-off | gif | still |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| android baseline, 1 | 0 | 0000 | 24 | 23 | 0 | 23 | 23 | 22 | 0 | 0 | 11 | 0 |
| android animator-0, 1 | 0 | 0000 | 24 | 21 | 0 | 23 | 23 | 23 | 0 | 0 | 11 | 0 |
| android transition-0, 1 | 0 | 1101 | 24 | 22 | 0 | 23 | 23 | 23 | 0 | 0 | 0 | 0 |
| android window-0, 1 | 0 | 0000 | 24 | 23 | 0 | 23 | 23 | 23 | 0 | 0 | 11 | 0 |
| android all-0, 1 | 0 | 1101 | 25 | 23 | 0 | 24 | 24 | 23 | 0 | 0 | 0 | 0 |
| android live, 1 | 0 | 0000 | 24 | 22 | 0 | 23 | 23 | 23 | 0 | 0 | 11 | 0 |
| android live, 2 | 1 | 1101 | 12 | 11 | 0 | 11 | 11 | 11 | 0 | 0 | 0 | 0 |
| android live, 3 | 2 | 0000 | 23 | 22 | 0 | 22 | 22 | 20 | 0 | 0 | 11 | 0 |

| Run, round | switcher-300 | implicit-opacity-300 | controller-forward-300-normal | controller-forward-300-preserve | pageview-nextpage-300 | route-push | route-pop | ink-tap | loop ends in 2 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| android baseline, 1 | 316 | 328 | 328 | 332 | 323 | 480 | 476 | 726 (19 changed) | 3 |
| android animator-0, 1 | 315 | 328 | 325 | 327 | 336 | 482 | 477 | 690 (35 changed) | 3 |
| android transition-0, 1 | 36 | 23 | 28 | 327 | 332 | 42 | 44 | 0 (0 changed) | 59 |
| android window-0, 1 | 330 | 332 | 331 | 330 | 330 | 482 | 485 | 726 (19 changed) | 3 |
| android all-0, 1 | 16 | 29 | 31 | 329 | 328 | 49 | 46 | 0 (0 changed) | 59 |
| android live, 1 | 315 | 327 | 330 | 320 | 329 | 481 | 492 | 722 (19 changed) | 3 |
| android live, 2 | 22 | 29 | 27 | 330 | 328 | 45 | 44 | 92 (2 changed) | 59 |
| android live, 3 | 321 | 330 | 331 | 325 | 329 | 480 | 478 | 716 (19 changed) | 3 |

### iOS 27.2 simulator, iPhone 17 (ios.txt)

| Run, round | told | flags (mq.dA f.dA f.rM sem.dA) | samples | rab | rab-paused | cpi | lpi | cai | cai-off | tickermode-off | gif | still |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ios reduce-motion-off, 1 | 0 | 0000 | 24 | 23 | 0 | 23 | 23 | 21 | 0 | 0 | 11 | 0 |
| ios reduce-motion-on, 1 | 0 | 0010 | 25 | 24 | 0 | 24 | 24 | 23 | 0 | 0 | 11 | 0 |
| ios reduce-motion-live, 1 | 0 | 0000 | 25 | 24 | 0 | 24 | 24 | 24 | 0 | 0 | 11 | 0 |
| ios reduce-motion-live, 2 | 1 | 0010 | 24 | 23 | 0 | 23 | 23 | 22 | 0 | 0 | 11 | 0 |
| ios reduce-motion-live, 3 | 2 | 0000 | 24 | 23 | 0 | 23 | 23 | 22 | 0 | 0 | 11 | 0 |

| Run, round | switcher-300 | implicit-opacity-300 | controller-forward-300-normal | controller-forward-300-preserve | pageview-nextpage-300 | route-push | route-pop | ink-tap | loop ends in 2 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ios reduce-motion-off, 1 | 326 | 329 | 328 | 312 | 330 | 529 | 545 | 466 (21 changed) | 3 |
| ios reduce-motion-on, 1 | 319 | 329 | 328 | 328 | 331 | 529 | 545 | 464 (21 changed) | 3 |
| ios reduce-motion-live, 1 | 332 | 326 | 328 | 328 | 316 | 511 | 528 | 463 (21 changed) | 3 |
| ios reduce-motion-live, 2 | 318 | 329 | 328 | 330 | 329 | 530 | 530 | 450 (21 changed) | 3 |
| ios reduce-motion-live, 3 | 319 | 327 | 330 | 329 | 331 | 528 | 529 | 447 (21 changed) | 3 |

### Web, Chromium and WebKit (web.txt)

| Run, round | told | flags (mq.dA f.dA f.rM sem.dA) | samples | rab | rab-paused | cpi | lpi | cai | cai-off | tickermode-off | gif | still |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium load-none, 1 | 1 | 0000 | 24 | 23 | 0 | 23 | 23 | 21 | 0 | 0 | 11 | 0 |
| chromium load-none, 2 | 1 | 0000 (no end line) | 26 | 25 | 0 | 25 | 25 | 24 | 0 | 0 | 11 | 0 |
| chromium load-reduce, 1 | 1 | 1111 | 24 | 23 | 0 | 23 | 23 | 21 | 0 | 0 | 0 | 0 |
| chromium load-reduce, 2 | 1 | 1111 (no end line) | 26 | 25 | 0 | 25 | 25 | 24 | 0 | 0 | 0 | 0 |
| chromium live, 1 | 1 | 0000 | 24 | 23 | 0 | 23 | 23 | 21 | 0 | 0 | 11 | 0 |
| chromium live, 2 | 2 | 0000 then 1111 | 26 | 25 | 0 | 25 | 25 | 24 | 0 | 0 | 11 | 0 |
| chromium live, 3 | 2 | 1111 | 26 | 25 | 0 | 25 | 25 | 24 | 0 | 0 | 0 | 0 |
| chromium live, 4 | 3 | 0000 | 26 | 25 | 0 | 25 | 25 | 23 | 0 | 0 | 11 | 0 |
| webkit load-none, 1 | 1 | 0000 | 26 | 25 | 0 | 25 | 25 | 23 | 0 | 0 | 11 | 0 |
| webkit load-none, 2 | 1 | 0000 (no end line) | 26 | 25 | 0 | 25 | 25 | 23 | 0 | 0 | 11 | 0 |
| webkit load-reduce, 1 | 1 | 1111 | 27 | 26 | 0 | 26 | 26 | 24 | 0 | 0 | 0 | 0 |
| webkit load-reduce, 2 | 1 | 1111 (no end line) | 27 | 26 | 0 | 26 | 26 | 24 | 0 | 0 | 0 | 0 |
| webkit live, 1 | 1 | 0000 | 27 | 26 | 0 | 26 | 26 | 23 | 0 | 0 | 12 | 0 |
| webkit live, 2 | 2 | 0000 then 1111 | 28 | 27 | 0 | 27 | 27 | 24 | 0 | 0 | 11 | 0 |
| webkit live, 3 | 2 | 1111 | 27 | 26 | 0 | 26 | 26 | 23 | 0 | 0 | 0 | 0 |
| webkit live, 4 | 3 | 0000 | 27 | 26 | 0 | 26 | 26 | 23 | 0 | 0 | 11 | 0 |

| Run, round | switcher-300 | implicit-opacity-300 | controller-forward-300-normal | controller-forward-300-preserve | pageview-nextpage-300 | route-push | route-pop | ink-tap | loop ends in 2 s |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| chromium load-none, 1 | 322 | 331 | 331 | 314 | 329 | 530 | 498 | 447 (21 changed) | 3 |
| chromium load-none, 2 | 323 | 328 | 328 | 329 |  |  |  |  |  |
| chromium load-reduce, 1 | 25 | 29 | 29 | 330 | 329 | 75 | 38 | 112 (2 changed) | 59 |
| chromium load-reduce, 2 | 22 | 27 | 29 | 330 | 330 | 49 | 32 | 94 (2 changed) |  |
| chromium live, 1 | 324 | 329 | 331 | 329 | 328 | 531 | 500 | 440 (21 changed) | 3 |
| chromium live, 2 | 323 | 330 | 330 | 330 | 313 | 45 | 34 | 96 (2 changed) | 59 |
| chromium live, 3 | 23 | 29 | 30 | 328 | 317 | 47 | 31 | 96 (2 changed) | 59 |
| chromium live, 4 | 324 | 328 | 317 | 313 | 330 | 530 | 499 | 446 (22 changed) | 3 |
| webkit load-none, 1 | 307 | 313 | 316 | 318 | 317 | 508 | 516 | 443 (25 changed) | 3 |
| webkit load-none, 2 | 309 | 313 | 316 | 316 |  |  |  |  |  |
| webkit load-reduce, 1 | 42 | 39 | 37 | 316 | 316 | 36 | 40 | 100 (2 changed) | 71 |
| webkit load-reduce, 2 | 40 | 36 | 40 | 316 | 314 | 40 | 40 | 89 (2 changed) |  |
| webkit live, 1 | 320 | 314 | 315 | 317 | 316 | 523 | 519 | 447 (25 changed) | 3 |
| webkit live, 2 | 309 | 313 | 317 | 316 | 317 | 37 | 32 | 91 (2 changed) | 71 |
| webkit live, 3 | 31 | 38 | 38 | 316 | 315 | 37 | 32 | 88 (2 changed) | 71 |
| webkit live, 4 | 310 | 315 | 315 | 316 | 316 | 523 | 518 | 438 (25 changed) | 3 |


## Web VoiceOver recording that failed (2026-12-04)

`voiceover-web-2026-12-04-fail.md.txt` is the first web VoiceOver recording, kept as it was written: 9 walks passed and 1 failed. In WebKit, `bad-fast-flash`'s end witness read "LogiPluginService has no windows" at 0, 0, 0, 0: another program on the Mac took VoiceOver's cursor during the move back. The judge refused the walk, as it should. The second recording, with nothing changed, passed all 10 walks and is the committed `docs/evidence/V09/voiceover-web.md`.
