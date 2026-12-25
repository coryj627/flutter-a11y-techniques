// L4 on web for I13 Drag and drop alternatives: what VoiceOver on macOS
// says on the chosen trail's radio button and on a move button, each given
// DOM focus; what it says, and what the page shows, after its own activation
// (VO-Space) of that button; and, in the two examples with no control, what
// a walk over the page reads. The walk itself, its judging and its holds,
// is `walk` in i13_vo_walks.js, which tool/test_voiceover_web_i13.py runs
// with stand-ins that are slow or fail at each step.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py I13`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ROWS, abortedRecord, commands, pageReaders, walk } from './i13_vo_walks.js';

const status = (page, slug) => page.locator(`[flt-semantics-identifier="i13-${slug}-status"]`);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I13/${slug}`, { waitUntil: 'load' });
    await expect(status(page, slug)).toHaveText('Nothing moved yet');
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    const button = (name) => page.getByRole('button', { name, exact: true });
    if (ROWS[slug].walk) {
      // Where VoiceOver's cursor is after that click is not known. It
      // follows DOM focus, so the walk begins at Back.
      await button('Back').focus();
      await expect(button('Back')).toBeFocused();
    }
    await waitUntilQuiet(page, 2000, 10000);
    const command = commands(voiceOver);
    const { listenForClick, readState } = pageReaders(page, slug);
    const results = await walk({
      browser: browserName, slug, log, readPhrase: lastPhrase, wait: () => page.waitForTimeout(READ_EVERY_MS),
      focus: (key) => (key === 'radio'
        ? page.getByRole('radio', { name: 'Lake loop', exact: true }) : button(ROWS[slug][key].name)).focus(),
      activate: async () => {
        // VoiceOver's cursor seems to take the pointer along. After the
        // move another row's button would come under it, and its tooltip
        // would be announced beside the status line (bad-focus-lost).
        await page.mouse.move(0, 0);
        await listenForClick();
        await command.activate();
      },
      next: command.next,
      readState,
    });
    for (const [key, { verdict, reason }] of Object.entries(results)) {
      expect(verdict, `${slug}-${key}: ${reason}`).toBe('right');
    }
    log.done();
  });
}
