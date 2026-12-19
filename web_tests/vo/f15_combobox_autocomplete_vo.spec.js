// L4 on web for F15 Combobox and autocomplete: what VoiceOver on macOS says
// on each example's field, as letters typed into it change its
// suggestions, on Down in the list, and on Enter, which chooses. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py F15`, which also writes the
// transcript.
//
// The field is given DOM focus, which VoiceOver's cursor follows. Letters
// and Backspace are typed with VoiceOver's own keyboard (voiceOver.type and
// voiceOver.press), as a person's are; Down and Enter are passed to the
// page. The whole walk, every awaited call passed in, is walkAll in
// f15_vo_walks.js, so that tool/test_voiceover_web_f15.py tests the spec's
// own code: after each row's speech the page is read, one reading at a
// time (the status line, the suggestions shown, the field's value and its
// aria-expanded, DOM focus), and judged with the speech. The row's verdict
// so far is held (vo_attempts.js) on every new phrase and after every
// reading, before the next await.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, observeOf, walkAll } from './f15_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f15-${slug}-${name}"]`);

/** The action of each row, not yet run. */
const ACTIONS = {
  field: (page, voiceOver, slug) => () => part(page, slug, 'field').locator('input').focus(),
  typed: (page, voiceOver) => () => voiceOver.type('l'),
  narrowed: (page, voiceOver) => () => voiceOver.type('o'),
  emptied: (page, voiceOver) => () => voiceOver.type('x'),
  refilled: (page, voiceOver) => () => voiceOver.press('Backspace'),
  moved: (page, voiceOver) => () => voiceOver.press('ArrowDown'),
  chosen: (page, voiceOver) => () => voiceOver.press('Enter'),
};

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    const verdicts = await walkAll({
      browser: browserName,
      slug,
      log,
      start: async () => {
        await page.goto(`/#/t/F15/${slug}`, { waitUntil: 'load' });
        await expect(part(page, slug, 'status')).toBeVisible();
        await activateBrowser(browserName);
        await page.bringToFront();
        // DOM focus on Search, the button after the field, as the place the
        // walk starts from; then quiet.
        await part(page, slug, 'next').focus();
        await waitUntilQuiet(page, 2000, 10000);
      },
      act: (row) => ACTIONS[row](page, voiceOver, slug),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, slug),
    });
    // Each row's verdict holds its speech and its readings. Done only after
    // every check.
    // The reasons are in the records; the error that ends the attempt
    // carries no speech.
    if (verdicts.some(([, judged]) => judged.verdict !== 'right')) throw new Error('a row was not right');
    log.done();
  });
}
