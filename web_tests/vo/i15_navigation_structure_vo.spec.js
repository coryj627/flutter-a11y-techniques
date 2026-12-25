// L4 on web for I15 Navigation structure: what VoiceOver on macOS says at
// each stop of each example's app, when Orders is opened with VoiceOver's
// own activation, and at the stop after it. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py I15`, which also writes the transcript.
//
// The walk opens the example's app, starts with DOM focus on Back and moves
// with VoiceOver's own next command. For `focused`, Orders is given DOM
// focus, which VoiceOver's cursor follows, and for `opened` it is activated
// there. The walk and its judge are in i15_vo_walks.js. From before it opens the app until after its last
// reading of the page, listener.js reads VoiceOver beside everything the
// walk awaits, and each command waits for VoiceOver's hint on the stop
// before, or for a limit (speech_end.js).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { waitLog } from './speech_end.js';
import { ALL, abortedRecord, commandOf, focusBack, focusOrders, observeOf, walkAll } from './i15_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="i15-${slug}-${name}"]`);

const begin = keepAttempts(test, abortedRecord);

// The longest walk is 12 rows. At most, in seconds: 30 for the start of
// VoiceOver and the page; 35 for the click and the two lookups before a
// focus, which give up after ten each, and for the page to open; 40 listened
// for; 122 waited for VoiceOver's hints, if none comes and the reads are slow
// (longestWait), and 5 more after `focused`; and 2 a row, 24, for the moves
// and the readings of the page. That is 256; the rest is room for a
// notification, and for a slow Mac.
const LIMIT_MS = 6 * 60 * 1000;

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    test.setTimeout(LIMIT_MS);
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I15/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'open')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walkAll({
      browser: browserName,
      slug,
      log,
      note: waitLog('I15', slug),
      // A real click puts keyboard focus in the page, and opens the app.
      open: async () => {
        await part(page, slug, 'open').click({ timeout: 10000 });
        await expect(page.getByText('Two parcels are on their way.', { exact: true })).toBeVisible();
      },
      back: () => focusBack(page),
      command: (row) => commandOf(row, voiceOver, () => focusOrders(page)),
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
