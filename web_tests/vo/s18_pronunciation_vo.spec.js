// L4 on web for S18 Pronunciation: what VoiceOver on macOS says as its
// cursor walks each example from the Back button to the example's text, the
// last thing on the screen. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// S18`, which also writes the transcript.
//
// NOT YET RUN: see the top of s18_vo_walks.js, which has the walk and its
// judge. listener.js reads VoiceOver beside all of it, and before each move
// the walk waits for VoiceOver's hint on the stop before, or for a limit
// (speech_end.js). No row may be silent, so there is no liveness capture.
// What is kept is words: how VoiceOver spoke them is not.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { focusBack, moveNext } from './i16_vo_walks.js';
import { ALL, abortedRecord, walk } from './s18_vo_walks.js';

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.setTimeout(4 * 60 * 1000);
    const log = begin(browserName, slug);
    await page.goto(`/#/t/S18/${slug}`, { waitUntil: 'load' });
    const heading = page.getByRole('heading', { name: 'Example', level: 2 });
    await expect(heading).toBeVisible();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: [
        // A real click, on inert text, puts keyboard focus in the page.
        (command) => command(() => heading.click({ timeout: 10000 }))(),
        (command) => focusBack(page, command),
      ],
      move: () => moveNext(voiceOver),
      readTitle: () => page.evaluate(() => {
        const found = document.querySelectorAll('flt-semantics-host h1');
        return found.length === 1 ? found[0].textContent.replace(/\s+/g, ' ').trim() : `(${found.length} titles)`;
      }),
      readPhrase: lastPhrase,
      note: waitLog('S18', `${browserName} ${slug}`),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
