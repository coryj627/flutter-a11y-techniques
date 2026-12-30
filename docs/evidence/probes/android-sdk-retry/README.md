# Android probe: a broken SDK download that CI tries again

Run on 2026-12-30 on GitHub's `ubuntu-latest` image (ubuntu-26.04, version
20261214.36.1, sdkmanager 20.0), run 52809253846, from a throwaway branch that
was never a pull request.

On `main`, android-shard (2) failed twice before a test had run, in runs
52612369824 and 52776715341. In both logs this is the last thing `sdkmanager`
wrote, just before the action failed:

```
Warning: An error occurred while preparing SDK package Google APIs Intel x86_64 Atom System Image: Error reading Zip content from a SeekableByteChannel.
```

`tool/ci_android_sdk.sh` installs the emulator and the system image with up to
three tries (D34 in `docs/requirements.md`). Its own tests use a stand-in for
`sdkmanager`. The probe asks whether the real one recovers from a broken file,
or stumbles over what the first try left behind, and whether
`android-emulator-runner` then finds both packages installed.

## How it was measured

`sdkmanager` was sent through a proxy on the runner (`proxy.py.txt`), which
passed everything on but the system image's file. That it cut short after
200 MB without saying so, gave with its last 1 MB as zeros, or stopped sending
after 100 MB. Four jobs ran at once, one for each case (`run.sh.txt`,
`probe_ci.yml.txt`).

## What it did

| Case | The image's file, try by try | Ended | On the run's page |
| --- | --- | --- | --- |
| `sdkmanager` alone, called twice | cut short; whole | first call failed after 11 s, second passed | nothing |
| The script recovers | cut short; zeros at the end; whole | passed after 80 s | a warning: 3 tries |
| The script gives up | zeros at the end; cut short; zeros at the end | failed after 57 s | an error |
| The file stops arriving | stops after 100 MB; whole | passed after 104 s | a warning: 2 tries |

- Both kinds of broken file gave the message above, word for word. Which of
  them, if either, Google's server sent on `main` is not known.
- After a failed try the image's folder was there, holding only a folder
  `.installer`. Nothing had to be cleared: every try asked for the whole file
  again.
- The emulator, installed in the first try, was not downloaded again.
- In the stalled case the script's limit was 60 seconds, not the usual 240.
  Without a limit of its own the call would have waited; how long was not
  measured.
- After the script, the two calls that the action makes ended with 0 and
  downloaded neither file.

`ci_run.txt` has the lines of the logs.
