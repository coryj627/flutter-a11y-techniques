// Every attempt of a retried web VoiceOver walk, kept: used by C08's,
// C09's, C10's, C11's and C14's specs. tool/voiceover_web.py keeps every
// record that carries its attempt (withAttempt), and lists an attempt that
// stopped before it was done, by its aborted record, as incomplete.
//
// No VoiceOver here: tool/test_voiceover_web_attempt_records.py runs it
// with node under a stand-in for Playwright's `test`.
import { withAttempt } from './vo_logic.js';

/** The slug of a test titled "voiceover reads <slug>". */
export const slugOf = (title) => title.replace(/^voiceover reads /, '');

/**
 * Registers an afterEach on `test` and returns `begin(browserName, slug)`,
 * which a test calls first, after its skip, and which returns the
 * attempt's log:
 *
 * - `print(line, key)` prints a record with its attempt at once, and
 *   forgets the record held under `key`, if any;
 * - `hold(key, line)` keeps a record to be printed only if the attempt
 *   stops before it is done: a row judged as soon as its capture is
 *   complete, whose full record waits on a later step that may fail
 *   (a read of the page, the next move);
 * - `drop(key)` forgets the record held under `key`, if any;
 * - `done()` marks the attempt as ended: called last in the test.
 *
 * In afterEach, an attempt that did not end prints the records it holds,
 * then an aborted record (`abortedRecord(browserName, slug, why)`, from the
 * technique's walks file). An attempt that failed before its test began, in
 * a fixture such as Guidepup's start of VoiceOver, prints one too, named
 * from the test's title and project (Codex, round 1 of the attempt
 * records). A skipped test prints nothing.
 */
export function keepAttempts(test, abortedRecord) {
  let current = null;
  test.afterEach(async ({}, testInfo) => {
    const walk = current;
    current = null;
    if (testInfo.status === 'skipped') return;
    if (walk?.ended) return;
    const browserName = walk?.browserName ?? testInfo.project.name;
    const slug = walk?.slug ?? slugOf(testInfo.title);
    const attempt = walk?.attempt ?? testInfo.retry;
    for (const line of walk?.held.values() ?? []) console.log(withAttempt(line, attempt));
    const why = testInfo.error?.message ?? `the test ${testInfo.status}`;
    console.log(withAttempt(abortedRecord(browserName, slug, why), attempt));
  });
  return (browserName, slug) => {
    const walk = { browserName, slug, attempt: test.info().retry, held: new Map(), ended: false };
    current = walk;
    return {
      print(line, key) {
        if (key !== undefined) walk.held.delete(key);
        console.log(withAttempt(line, walk.attempt));
      },
      hold(key, line) {
        walk.held.set(key, line);
      },
      drop(key) {
        walk.held.delete(key);
      },
      done() {
        walk.ended = true;
      },
    };
  };
}
