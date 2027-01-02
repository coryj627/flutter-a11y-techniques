// L4 on web for C19 Data table: what VoiceOver on macOS says at each stop of
// each example, over every heading and cell of its table. Needs Guidepup's
// setup and macOS automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py C19`, which also writes the transcript.
//
// NOT YET RUN: written without VoiceOver (2027-01-02). The phrases it expects
// are predicted from other techniques' recordings (c19_vo_walks.js).
//
// The walk puts DOM focus on Back and moves with VoiceOver's own next command
// from stop to stop, one move a row, to the end of the named group round the
// table. Before each command after the first it waits for VoiceOver's hint on
// the stop before, or for a limit (speech_end.js). The walk, its start and
// its judge are in c19_vo_walks.js, every awaited call passed in; listener.js
// reads VoiceOver beside all of them, from the start to the end.
//
// The time: the longest walk has 20 rows, and no recording says how long a
// table's stops take. I16's nine took at most 53 s, about six seconds each.
// The limit is eight minutes. It is there for a walk that hangs.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, focusBack, moveNext, observeOf, walk } from './c19_vo_walks.js';

const LIMIT_MS = 8 * 60 * 1000;

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    test.setTimeout(LIMIT_MS);
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C19/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('table')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: [(command) => focusBack(page, command)],
      move: () => moveNext(voiceOver),
      readPhrase: lastPhrase,
      note: waitLog('C19', slug),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
