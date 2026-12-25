// L4 on web for I13 Drag and drop alternatives: what VoiceOver on macOS
// says on the chosen trail's radio button and on a move button, each given
// DOM focus; what it says, and what the page shows, after its own activation
// (VO-Space) of that button; and, in the two examples with no control, what
// a walk over the page reads. The walk itself, its judging and its holds,
// is `walk` in i13_vo_walks.js, from the click that starts it, which tool/test_voiceover_web_i13.py runs
// with stand-ins that are slow or fail at each step.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py I13`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { speechEnd, waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ROWS, abortedRecord, commands, pageReaders, walk } from './i13_vo_walks.js';

const status = (page, slug) => page.locator(`[flt-semantics-identifier="i13-${slug}-status"]`);

const begin = keepAttempts(test, abortedRecord);

// The config's 3 minutes are enough. The longest walk, bad-drag-only's, has
// 14 stops of up to 188 characters: if VoiceOver gives no hint at all, the
// waits take 82 s (longestWait), the rows 15 s and the three times it
// listens on 30 s at most; VoiceOver's start, about 20 s, comes on top: 147 s.
// A click or a focus that finds nothing does not wait for that.
test.use({ actionTimeout: 10000 });

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I13/${slug}`, { waitUntil: 'load' });
    await expect(status(page, slug)).toHaveText('Nothing moved yet');
    await activateBrowser(browserName);
    await page.bringToFront();
    const button = (name) => page.getByRole('button', { name, exact: true });
    const command = commands(voiceOver);
    const { listenForClick, readState } = pageReaders(page, slug);
    const results = await walk({
      browser: browserName, slug, log,
      end: speechEnd({ readPhrase: lastPhrase, note: waitLog('I13', `${browserName} ${slug}`) }),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      // A real click, on inert text, puts keyboard focus in the page.
      click: () => page.getByRole('heading', { name: 'Example', level: 2 }).click(),
      focus: async (key) => {
        const control = {
          radio: () => page.getByRole('radio', { name: 'Lake loop', exact: true }), back: () => button('Back'),
        }[key] ?? (() => button(ROWS[slug][key].name));
        await control().focus();
        if (key === 'back') await expect(control()).toBeFocused();
      },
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
