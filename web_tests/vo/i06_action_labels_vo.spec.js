// L4 on web for I06 Action labels: what VoiceOver on macOS says on each
// example's control and on the stops after it. Needs Guidepup's setup and
// macOS automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py I06`, which also writes the transcript.
//
// NOT RECORDED YET: see i06_vo_walks.js, which has the walk, what each stop
// may say, and the judge. Chromium only, as what WebKit's stops say was not
// worked out.
//
// The time: speech_end.js's longestWait for the longest walk, four short
// stops and the click, is under 60 s, and each row listens for 3 s. The
// default limit of playwright.config.js, 180 s, is enough; it is there for a
// walk that hangs.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase } from './vo_helpers.js';
import { waitLog } from './speech_end.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, abortedRecord, nameOf, walk } from './i06_vo_walks.js';

const LOOKUP = { timeout: 10_000 };
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/I06/${slug}`, { waitUntil: 'load' });
    await expect(page.locator(`[flt-semantics-identifier="i06-${slug}-count"]`)).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // By its name, since bad-label-lost's has no identifier.
    const control = page.getByRole('button', { name: nameOf(slug), exact: true });
    await control.waitFor(LOOKUP);
    const verdicts = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      note: waitLog('I06', slug),
      focusStart: () => control.focus(LOOKUP),
      // Without the option Guidepup reads VoiceOver itself before the
      // command returns; listener.js does that, beside it.
      next: () => voiceOver.next({ capture: false }),
    });
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
