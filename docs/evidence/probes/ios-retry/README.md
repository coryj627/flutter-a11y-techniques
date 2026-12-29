# iOS probe: a failed test that CI runs once more

Run on 2026-12-29 on GitHub's `macos-latest` image (macos-26-arm64, Xcode
26.6, an iPhone 17 simulator on iOS 26.5), run 52464790439, from a throwaway
branch that was never a pull request. Flutter 3.47.5.

`tool/ci_ios_tests.sh` runs a shard's one failed test once more (D33 in
`docs/requirements.md`). Its own tests use stand-ins for `xcodebuild` and
`xcresulttool`. The probe asks whether it does the same with the real ones on
CI, and whether GitHub shows the warning.

## How it was measured

One made-up test class of two tests, neither of which opens the app
(`probe.swift.txt`), was the only class of a shard. The script ran on it five
times, each time with other results, in one job (`probe_ci.yml.txt`). The
script was the one on this branch at the time, commit e4cb164b.

## What it did

| Case | Second run | Step ended | On the run's page |
| --- | --- | --- | --- |
| No test fails | none | passed | nothing |
| One test fails, then passes | yes | passed | a warning with the test and its first failure |
| One test fails twice | yes | failed | an error with both failures |
| Two tests fail | none | failed | an error that names both |
| One test fails, and is skipped the second time | yes | failed | an error that says so |

- xcodebuild ends with 65 when a test failed: the script runs a test again only
  then, and it did in three cases.
- A test that is skipped the second time does not pass the shard: the error in
  the last case gives the result as the reason. xcodebuild itself called that
  run a success ("TEST EXECUTE SUCCEEDED"). Its exit code was not printed.
- The first failure in the second case held two lines that are commands to
  GitHub, `::stop-commands::` and `::error::`. xcodebuild wrote them to the log
  at the start of a line, and GitHub acted on neither: the page has no such
  error, and the warning came through.
- The step's output `retried` was `true` in the three cases with a second run,
  and the files of the second case were uploaded though its step passed. The
  uploaded files were not opened.
- A second run of a test that takes no time added 12 to 35 seconds.

`ci_run.txt` has the lines of the log, the annotations on the run's page, the
upload's record and the times.

## Its first use on a real test

The same day, in the full run of the pull request that added it (run
52471929363), S15's `testButtonsKeepTheHintOutOfTheLabel` failed in a shard of
185 tests and passed when it was run again (`ci_first_use.txt`). The shard
passed, the warning is on the run's page, and the first run's results were
uploaded. From the end of the first run to the end of the step took 118 seconds,
69 of them the test.

The test had failed on two taps, not one: of its eight, each in a launch of its
own, the sixth and the seventh changed nothing. The warning gives only the first
failure. Two in a row do not look like losses that have nothing to do with each
other, at a rate of 1 in 600
([lost input](../ios-lost-input/README.md)). The recording was not looked at, so
the cause is not known, and a fault of the app's own is not ruled out.
