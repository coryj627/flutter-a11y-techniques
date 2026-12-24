// L4 on web for I14 Scrolling regions: what VoiceOver on macOS says as its
// cursor moves through a part of the screen that scrolls, and whether each
// part it comes to is brought into view: the screens of text, the box with
// buttons and the box without, and the sideways row of cards. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py I14`, which also writes the
// transcript.
//
// The walk is walkAll in i14_vo_walks.js, given every call it awaits: the
// first row's setup (prepare, here), VoiceOver's reads, the polling waits
// and the page's readings, so that tool/test_voiceover_web_i14.py runs the
// same walk and fails each await in turn. No row may be silent: a row where
// nothing was heard is wrong, so there is no liveness capture.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, SCREENS, START, abortedRecord, observeOf, rowsOf, walkAll } from './i14_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="i14-${slug}-${name}"]`);

/**
 * The setup of the first row of `slug`, then its action; a later row's
 * setup does nothing, and its action is one VO-Right.
 */
function prepareOf(page, voiceOver, slug) {
  let started = false;
  return async (row) => {
    if (started) return () => voiceOver.next();
    started = true;
    // DOM focus on a button, which VoiceOver's cursor follows.
    const from = row === 'opened' ? 'open' : START[slug];
    await (from === 'Back' ? page.getByRole('button', { name: 'Back', exact: true }) : part(page, slug, from)).focus();
    await waitUntilQuiet(page, 2000, 10000);
    return row === 'opened' ? () => voiceOver.act() : () => voiceOver.next();
  };
}

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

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
      prepare: prepareOf(page, voiceOver, slug),
      readPhrase: lastPhrase,
      // What Guidepup logged while the row's action was awaited: read right
      // after every action (i14_vo_walks.js, walkRow, loggedPhrases).
      readLogged: () => voiceOver.lastSpokenPhrase(),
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
