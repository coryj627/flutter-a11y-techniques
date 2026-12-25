// L4 on web for I14 Scrolling regions: what VoiceOver on macOS says as its
// cursor moves through a part of the screen that scrolls, and whether the
// part it comes to is then in view (at least 16 pixels of its height and 40
// of its width): the screens of text, the box with buttons and the box
// without, and the sideways row of cards. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py I14`, which also writes the
// transcript.
//
// The walk is walkAll in i14_vo_walks.js, given every call it awaits: the
// start and VoiceOver's commands (commandsOf there), VoiceOver's reads, the
// pause between them and the page's readings, so that
// tool/test_voiceover_web_i14.py runs the same walk and slows and fails each
// await in turn. listener.js reads VoiceOver beside all of them, from the
// first row's command to the end of the walk.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ATTEMPT_MS, SCREENS, abortedRecord, commandsOf, observeOf, rowsOf, walkAll } from './i14_vo_walks.js';

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

// Not test.setTimeout in the test: VoiceOver's own start counts too.
test.describe.configure({ timeout: ATTEMPT_MS });

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I14/${slug}`, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { name: 'Example', level: 2 })).toBeVisible();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const verdicts = await walkAll({
      browser: browserName,
      slug,
      log,
      ...commandsOf(page, voiceOver, slug, () => waitUntilQuiet(page, 2000, 10000)),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, slug),
    });
    // Each row's verdict holds its speech and its readings. Done only after
    // every check.
    expect(verdicts.map(([row]) => row)).toEqual(rowsOf(slug));
    expect(rowsOf(slug)[0] === 'opened', slug).toBe(SCREENS.includes(slug));
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
