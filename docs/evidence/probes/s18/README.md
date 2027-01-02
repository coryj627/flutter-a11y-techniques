# S18 probe: what a spelled-out part becomes

2027-01-02, Flutter 3.47.5. Throwaway code, kept as text.
Thirty-five fixtures (`probe.dart.txt`, p01 to p35). iOS was not probed.

| File | What it is |
| --- | --- |
| `probe.dart.txt`, `probe_test.dart.txt`, `flutter_test.txt` | The fixtures, the widget test that prints each node's attributes, and its output |
| `probe_s18.config.js.txt`, `probe_s18.spec.js.txt`, `web.txt` | The web in Chromium and WebKit: each fixture's elements, with no styles |
| `ProbeS18Test.kt.txt`, `probe_android.py.txt`, `android-tree.txt` | Android 17 emulator without TalkBack: each node's texts and spans |
| `recorder/` | A speech engine that records (below), built with the SDK's own tools |
| `android-talkback-log.txt` | TalkBack over every fixture with that engine: TalkBack's own log line for each fragment, and what the engine was given. Filtered: "Back", "Button", TalkBack's hint and the app's name are left out, and the second line of a text with a line break is in the `TTSREC` line only |
| `android_320x640.sh.txt`, `android_320x640.txt` | S18's own Android tests (not the probe's) at the size of CI's emulator; the one skipped is the TalkBack walk, which needs TalkBack |
| `controls.sh.txt`, `compare_wav.py.txt`, `sound.md` | The engine alone, the comparison, and its numbers |

## How the sound was captured

TalkBack's log says which spans a fragment has. It does not say what is heard.
The emulator's sound cannot be recorded from the log, so the probe put an
engine of its own in the way: `dev.probe.ttsrecorder` is set as the device's
speech engine for one run (`tts_default_synth`), logs each text TalkBack sends
with every span on it, gives the same object to Google's engine with
`synthesizeToFile`, keeps the file, and plays it. Afterwards the setting was
put back to what it was (none) and the app uninstalled. The sound files are not
kept here; `sound.md` has the numbers.

## What was found

- **The mark reaches the engine, and the engine makes another sound of it.**
  For "Your code is 2525." TalkBack sent the span over the code. The sound was
  that of "Your code is two five two five." (0.07), and not that of the
  unmarked sentence (3.51). "2525" alone, unmarked, sounds like "two thousand
  five hundred twenty five" (0.06).
- **Flutter's span has no `ARG_VERBATIM`.** Android's reference calls it
  required. Google's engine makes the same of it with and without (0.03 to
  0.17).
- **0001 needs no mark with this engine** (0.09 between marked and unmarked).
- **Punctuation is named inside the mark.** `name?.length;` marked sounds like
  its letters with "question mark dot" and "semicolon" (0.07), and nothing like
  the unmarked text (6.25).
- **JSON and "Jason" sound alike already** (0.10), and so do "Bass" and "Base"
  (0.09).
- **Kept** in p01, p03, p05 to p10, p12 to p18, p21 to p24, p30, p32, p33 and
  p35. **Lost** in p11 (`Text`'s `semanticsLabel`), p19 (an announcement), p20
  and p34 (a tooltip's `richMessage`), and p29 (text in a `WidgetSpan`). An
  empty part (p25) gives nothing and no error.
- **The web has nothing of it**, in either browser: p01 and p02 have the same
  markup, as have p03 and p04, and p31 and p32.

Limits: one engine, one voice, US English; the files were measured and not
listened to.
