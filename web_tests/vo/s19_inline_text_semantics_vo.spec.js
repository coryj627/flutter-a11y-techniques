// L4 on web for S19 Inline text semantics: what VoiceOver on macOS says at
// each stop of each example. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py S19`,
// which also writes the transcript. It has not been run yet (s19_vo_walks.js).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, focusBack, moveNext, walk } from './s19_vo_walks.js';

// Six rows at most, and the waits of speech_end.js.
const LIMIT_MS = 4 * 60 * 1000;

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    test.setTimeout(LIMIT_MS);
    const log = begin(browserName, slug);
    await page.goto(`/#/t/S19/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', exact: true })).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: (command) => focusBack(page, command),
      move: () => moveNext(voiceOver),
      readPhrase: lastPhrase,
      note: waitLog('S19', slug),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
