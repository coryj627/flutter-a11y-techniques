// L4 on web for S18 Pronunciation: what VoiceOver on macOS says as its
// cursor walks each example from the Back button to the example's text, the
// last thing on the screen. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// S18`, which also writes the transcript. NOT RUN YET (2027-01-02).
//
// The walk is walkAll in s18_vo_walks.js, given every call it awaits, so
// that tool/test_voiceover_web_s18.py runs the same walk with stand-ins that
// are slow or fail. listener.js hears VoiceOver from the first of them to
// the last. No row may be silent, so there is no liveness capture. What is
// kept is words: how VoiceOver spoke them is not.
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, SENT, abortedRecord, focusBack, longestWalk, observeOf, rowsOf, timesText, walkAll } from './s18_vo_walks.js';

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

// When each move was sent and each phrase read, with no speech: beside the
// run's log, one block an attempt, a stopped one's too.
const TIMES = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../build/evidence/S18/voiceover-web-times.log');
let times = [];
test.beforeEach(() => { times = []; });
test.afterEach(async ({ browserName }, info) => {
  await mkdir(path.dirname(TIMES), { recursive: true });
  await appendFile(TIMES, timesText(`${new Date().toISOString()} ${browserName}, ${info.title}, attempt ${info.retry + 1}, ms`, times));
});

for (const walk of ALL) {
  test(`voiceover reads ${walk}`, async ({ page, voiceOver, browserName }) => {
    // The walk at its longest without help (longestWalk), and a minute for
    // VoiceOver's start, the page and the commands themselves.
    test.setTimeout(longestWalk(walk) + 60_000);
    const log = begin(browserName, walk);
    await page.goto(`/#/t/S18/${walk}`, { waitUntil: 'load' });
    const heading = page.getByRole('heading', { name: 'Example', level: 2 });
    await expect(heading).toBeVisible();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walkAll({
      browser: browserName,
      walk,
      log,
      start: [
        // A real click, on inert text, puts keyboard focus in the page.
        () => heading.click({ timeout: 10_000 }),
        () => focusBack(page),
      ],
      // Returns once the key is sent: listener.js reads what follows.
      next: () => voiceOver.next(SENT),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
      note: waitLog('S18', `${browserName} ${walk}`),
      times,
    });
    // Each row's verdict holds its speech and its reading. Done only after
    // every check.
    expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));
    for (const [row, judged] of verdicts) expect(judged.verdict, `${walk} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
