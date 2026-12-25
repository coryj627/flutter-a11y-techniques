// L4 on web for I15 Navigation structure: what VoiceOver on macOS says at
// each stop of each example's app, when Orders is opened with VoiceOver's
// own activation, and at the stop after it. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py I15`, which also writes the transcript.
//
// The walk starts with DOM focus on Back and moves with VoiceOver's own next
// command. For `focused`, Orders is given DOM focus, which VoiceOver's cursor
// follows, and for `opened` it is activated there. The walk and its judge
// are in i15_vo_walks.js, every awaited call passed in: the row's verdict so far is held on every new phrase and after
// every reading of the page, before the next await. Nothing but the start is
// waited for between two rows, so nothing is said unjudged.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, observeOf, rowsOf, walkAll } from './i15_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="i15-${slug}-${name}"]`);

/** Orders in the bar: a tab, or in bad-no-current a button. */
const orders = (page) => page.getByRole('tab', { name: 'Orders', exact: true })
  .or(page.getByRole('button', { name: 'Orders', exact: true }));

/** Puts VoiceOver where `row` starts and returns the row's action. */
async function prepare(page, voiceOver, slug, row) {
  if (row === rowsOf(slug)[0]) {
    await page.getByRole('button', { name: 'Back', exact: true }).focus();
    await waitUntilQuiet(page, 2000, 10000);
  }
  if (row === 'focused') return () => orders(page).focus();
  if (row === 'opened') return () => voiceOver.act();
  return () => voiceOver.next();
}

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I15/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'open')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click puts keyboard focus in the page, and opens the app.
    await part(page, slug, 'open').click();
    await expect(page.getByText('Two parcels are on their way.', { exact: true })).toBeVisible();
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
