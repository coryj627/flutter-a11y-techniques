// L4 on web for F05 Redundant entry: what VoiceOver on macOS says as the
// "same as shipping" box or switch is ticked with VoiceOver's own
// activation and its cursor then moves onto the billing street address the
// tick filled in; and as Next is activated, the second step opens, and the
// cursor moves on to its order number, carried from the first step on
// good-steps and empty on bad-asks-again. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py F05`, which also writes the transcript.
//
// The walk is walkAll in f05_vo_walks.js, given every call it awaits: the
// first row's setup (prepare, here), VoiceOver's reads, the polling waits
// and the page's readings, so that tool/test_voiceover_web_f05.py runs the
// same walk and fails each await in turn. Typing is done with Playwright's
// keyboard into the field it clicked, as a person types. No row may be
// silent: a row where nothing was heard is wrong, so there is no liveness
// capture.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ADDRESSES, ALL, abortedRecord, observeOf, walkAll } from './f05_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f05-${slug}-${name}"]`);

/** Clicks into the field and types `text`. */
async function typeInto(page, slug, name, text) {
  await part(page, slug, name).locator('input').click();
  await page.waitForTimeout(300);
  await page.keyboard.type(text);
  await page.waitForTimeout(300);
}

/**
 * The setup of the first row of `slug`, then its action; a later row's
 * setup does nothing, and its action is one VO-Left (`back`) or one
 * VO-Right.
 */
function prepareOf(page, voiceOver, slug) {
  return async (row) => {
    if (row === 'ticked') {
      await typeInto(page, slug, 'ship-street', '12 Test Lane');
      await typeInto(page, slug, 'ship-postal', 'TE1 1ST');
      // DOM focus on the box or the switch, which VoiceOver's cursor follows.
      const same = part(page, slug, 'same');
      const control = (await same.locator('[aria-checked]').count()) > 0 ? same.locator('[aria-checked]') : same;
      await control.focus();
      await waitUntilQuiet(page, 2000, 10000);
      return () => voiceOver.act();
    }
    if (row === 'opened') {
      await typeInto(page, slug, 'order', 'ORD-0042');
      await part(page, slug, 'next').focus();
      await waitUntilQuiet(page, 2000, 10000);
      return () => voiceOver.act();
    }
    if (row === 'back') return () => voiceOver.previous();
    return () => voiceOver.next();
  };
}

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done prints the records it holds and an aborted record, in fixed words.
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F05/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'count')).toBeVisible();
    // Flutter attaches its text editing a moment after the tree appears.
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
      // What Guidepup logged for the last move: read only where VoiceOver's
      // help replaced its reading of a field (f05_vo_walks.js, withLogged).
      readLogged: () => voiceOver.lastSpokenPhrase(),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      observe: observeOf(page, slug),
    });
    // Each row's verdict holds its speech and its readings. Done only after
    // every check.
    expect(verdicts.map(([row]) => row)).toEqual(ADDRESSES.includes(slug) ? ['ticked', 'billing', 'back', 'again'] : ['opened', 'title', 'order', 'back', 'again']);
    for (const [row, judged] of verdicts) expect(judged.verdict, `${slug} ${row}: ${judged.reason}`).toBe('right');
    log.done();
  });
}
