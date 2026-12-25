// L4 on web for I16 Breadcrumb: what VoiceOver on macOS says at each stop of
// the shop's deepest page, in each example. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py I16`, which also writes the transcript.
//
// The walk opens the shop, puts DOM focus on Back and moves with VoiceOver's
// own next command from stop to stop, one move a row, to the page's line of
// text. Before each command after the first it waits for VoiceOver's hint on
// the stop before, or for a limit (speech_end.js). The walk, its start and
// its judge are in i16_vo_walks.js, every awaited call passed in; listener.js
// reads VoiceOver beside all of them, from before the shop opens to the end.
//
// The time: speech_end.js's longestWait for the longest walk is 55 s (nine
// rows, 46 s, and Back twice, 9 s: the shop opens with focus there). The three
// seconds listened to in each row are 27 s if none of the wait is in them, and
// the start's four lookups 40 s if each takes all it may. That is 122 s, and
// VoiceOver's own start: it fits the 180 s of playwright.config.js. An attempt
// took 44 to 53 s in the first recording.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, focusBack, moveNext, observeOf, openShop, walk } from './i16_vo_walks.js';

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I16/${slug}`, { waitUntil: 'load' });
    await expect(page.locator(`[flt-semantics-identifier="i16-${slug}-open"]`)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: [(command) => openShop(page, slug, command), (command) => focusBack(page, command)],
      move: () => moveNext(voiceOver),
      readPhrase: lastPhrase,
      note: waitLog('I16', slug),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
