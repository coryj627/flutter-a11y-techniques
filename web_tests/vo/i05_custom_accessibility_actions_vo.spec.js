// L4 on web for I05 Custom accessibility actions: what VoiceOver on macOS
// says on the first trail's first button, given DOM focus; what it says, and
// what the page shows, after its own activation (VO-Space) of that button;
// and, in the two examples with no control, what a walk over the page reads.
// The walk itself, its judging and its holds, is `walk` in i05_vo_walks.js,
// from the click that starts it, which tool/test_voiceover_web_i05.py runs
// with stand-ins that are slow or fail at each step.
//
// NOT RUN YET: there is no transcript, and no form in i05_vo_walks.js was
// heard in I05.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py I05`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { commands } from './i13_vo_walks.js';
import { speechEnd, waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, NOTHING, TIME_LIMIT, abortedRecord, controlOf, pageReaders, walk } from './i05_vo_walks.js';

const status = (page, slug) => page.locator(`[flt-semantics-identifier="i05-${slug}-status"]`);

const begin = keepAttempts(test, abortedRecord);

test.describe.configure({ timeout: TIME_LIMIT });
// A click or a focus that finds nothing does not wait that long.
test.use({ actionTimeout: 10000 });

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I05/${slug}`, { waitUntil: 'load' });
    await expect(status(page, slug)).toHaveText(NOTHING);
    await activateBrowser(browserName);
    await page.bringToFront();
    const command = commands(voiceOver);
    const { listenForClick, readState } = pageReaders(page, slug);
    const results = await walk({
      browser: browserName, slug, log,
      end: speechEnd({ readPhrase: lastPhrase, note: waitLog('I05', `${browserName} ${slug}`) }),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      // A real click, on inert text, puts keyboard focus in the page.
      click: () => page.getByRole('heading', { name: 'Example', level: 2 }).click(),
      focus: async (key) => {
        await controlOf(page, slug, key).focus();
        if (key === 'back') await expect(controlOf(page, slug, key)).toBeFocused();
      },
      activate: async () => {
        // VoiceOver's cursor takes the pointer along, and the button's new
        // name would be shown, and announced, as its tooltip (FL-248).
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
