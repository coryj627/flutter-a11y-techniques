// L4 on web for C27 Charts: what VoiceOver on macOS says as its cursor
// walks each example from the Back button to its last stop, and, once the
// button has shown the other year, the good chart's points and the stale
// ones again. Needs Guidepup's setup and macOS automation permissions on
// the machine. Run through `python3 tool/voiceover_web.py C27`, which also
// writes the transcript.
//
// The walk is walkAll in c27_vo_walks.js, given every call it awaits: the
// start on Back, the moves, VoiceOver's reads, the polling waits and the
// page's reading, so that tool/test_voiceover_web_c27.py runs the same walk
// and fails each await in turn. No row may be silent: a row where nothing
// was heard is wrong, so there is no liveness capture.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, EXPECTED, abortedRecord, isAfter, observeOf, rowsOf, slugOfWalk, walkAll } from './c27_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="c27-${slug}-${name}"]`);

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

for (const walk of ALL) {
  test(`voiceover reads ${walk}`, async ({ page, voiceOver, browserName }) => {
    const slug = slugOfWalk(walk);
    const log = begin(browserName, walk);
    await page.goto(`/#/t/C27/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'title')).toBeVisible();
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    if (isAfter(walk)) {
      await part(page, slug, 'switch').click();
      await expect(part(page, slug, 'title')).toHaveText(EXPECTED[walk].chart);
    }
    const verdicts = await walkAll({
      browser: browserName,
      walk,
      log,
      start: async () => {
        await page.getByRole('button', { name: 'Back' }).focus();
        await waitUntilQuiet(page, 2000, 10000);
      },
      next: () => voiceOver.next(),
      readPhrase: lastPhrase,
      // What Guidepup logged while the move was awaited: read right after
      // every move (c27_vo_walks.js, walkRow, loggedPhrases).
      readLogged: () => voiceOver.lastSpokenPhrase(),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, walk),
    });
    // Each row's verdict holds its speech and its reading. Done only after
    // every check.
    expect(verdicts.map(([row]) => row)).toEqual(rowsOf(walk));
    for (const [row, judged] of verdicts) expect(judged.verdict, `${walk} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
