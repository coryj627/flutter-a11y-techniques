// L4 on web for S07 Landmarks and regions: what VoiceOver on macOS says at each
// stop of the page each example opens, and on the way into and out of each
// landmark. Needs Guidepup's setup and macOS automation permissions on the
// machine. Run through `python3 tool/voiceover_web.py S07`, which also writes
// the transcript.
//
// NOT RECORDED YET: this spec has never been run, and there is no transcript.
// s07_vo_walks.js says which of the phrases it expects are guesses.
//
// The walk opens the page, puts DOM focus on Back and moves with VoiceOver's
// own next command from stop to stop, one move a row, to the page's last line
// of text. Before each command after the first it waits for VoiceOver's hint
// on the stop before, or for a limit (speech_end.js). The walk, its start and
// its judge are in s07_vo_walks.js, every awaited call passed in; listener.js
// reads VoiceOver beside all of them, from before the page opens to the end.
//
// The time: speech_end.js's longestWait for the longest walk, good-page's 17
// rows and Back twice, is 160 s. The three seconds listened to in each row are
// 51 s if none of the wait is in them, and the start's four lookups 40 s if
// each takes all it may. That is 251 s, and VoiceOver's own start, so the
// limit is six minutes. It is there for a walk that hangs.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, focusBack, moveNext, observeOf, openPage, walk } from './s07_vo_walks.js';

const LIMIT_MS = 6 * 60 * 1000;

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    test.setTimeout(LIMIT_MS);
    const log = begin(browserName, slug);
    await page.goto(`/#/t/S07/${slug}`, { waitUntil: 'load' });
    await expect(page.locator(`[flt-semantics-identifier="s07-${slug}-open"]`)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      start: [(command) => openPage(page, slug, command), (command) => focusBack(page, command)],
      move: () => moveNext(voiceOver),
      readPhrase: lastPhrase,
      note: waitLog('S07', slug),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
