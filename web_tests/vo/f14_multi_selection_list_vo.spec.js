// L4 on web for F14 Multi-selection list: what VoiceOver on macOS says as
// Tab takes DOM focus into the list and along it, as Space chooses an
// item, and on the item read again after the choice. Needs Guidepup's
// setup and macOS automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py F14`, which also writes the transcript.
//
// DOM focus is put on the app bar's Back; then Tab, Tab, Space, Shift+Tab
// and Tab are passed to the page, as a person's keys are (Shift+Tab by the
// page's keyboard, the others through VoiceOver), and VoiceOver's cursor
// follows DOM focus. The whole walk is walkAll in f14_vo_walks.js,
// with every awaited call passed in from here, so that
// tool/test_voiceover_web_f14.py runs this spec's own walk.
//
// After each row's speech the page is read, one reading at a time (the
// status line, the items' state, DOM focus), and judged with the speech
// (STATE in f14_vo_walks.js). The row's verdict so far is held
// (vo_attempts.js) on every new phrase and after every reading, before the
// next await.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, observeOf, walkAll } from './f14_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f14-${slug}-${name}"]`);

/** The action of each row, after what puts the page where the row starts. */
const ACTIONS = {
  first: async (page, voiceOver) => {
    await page.getByRole('button', { name: 'Back', exact: true }).focus();
    await waitUntilQuiet(page, 2000, 10000);
    return () => voiceOver.press('Tab');
  },
  next: async (page, voiceOver) => () => voiceOver.press('Tab'),
  toggled: async (page, voiceOver) => () => voiceOver.press('Space'),
  // Shift+Tab through VoiceOver lost its Shift in every attempt of the
  // first recording (focus went on to Peppers, as for Tab), so the page's
  // keyboard sends it; VoiceOver's cursor follows DOM focus the same way.
  back: async (page) => () => page.keyboard.press('Shift+Tab'),
  again: async (page, voiceOver) => () => voiceOver.press('Tab'),
};

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record.
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F14/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'status')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const verdicts = await walkAll({
      browser: browserName,
      slug,
      log,
      prepare: (row) => ACTIONS[row](page, voiceOver),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, slug),
    });
    // Each row's verdict holds its speech and its readings. Done only
    // after every check.
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
