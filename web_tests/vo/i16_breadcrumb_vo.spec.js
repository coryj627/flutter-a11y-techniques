// L4 on web for I16 Breadcrumb: what VoiceOver on macOS says at each stop of
// the shop's deepest page, in each example. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py I16`, which also writes the transcript.
//
// The walk starts with DOM focus on Back and moves with VoiceOver's own next
// command. The walk and its judge are in i16_vo_walks.js, every awaited call
// passed in: the row's verdict so far is held on every new phrase and after
// the reading of the page, before the next await. Nothing but the start is
// waited for between two rows, so nothing is said unjudged.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, moveNext, observeOf, rowsOf, walkAll } from './i16_vo_walks.js';

/** Puts VoiceOver where `row` starts and returns the row's action. */
async function prepare(page, voiceOver, slug, row) {
  if (row === rowsOf(slug)[0]) {
    await page.getByRole('button', { name: 'Back', exact: true }).focus();
    await waitUntilQuiet(page, 2000, 10000);
  }
  return () => moveNext(voiceOver);
}

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I16/${slug}`, { waitUntil: 'load' });
    const button = page.locator(`[flt-semantics-identifier="i16-${slug}-open"]`);
    await expect(button).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click puts keyboard focus in the page, and opens the shop.
    await button.click();
    await expect(page.getByText('Three cans are in stock.', { exact: true })).toBeVisible();
    await waitUntilQuiet(page, 2000, 10000);
    const verdicts = await walkAll({
      browser: browserName,
      slug,
      log,
      prepare: (row) => prepare(page, voiceOver, slug, row),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
