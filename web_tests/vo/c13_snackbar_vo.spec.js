// L4 on web for C13 Snackbar and transient messages: what VoiceOver on
// macOS announces when each example's message is shown, with keyboard
// focus left on the button that showed it, and, for the messages that
// stay, what it reads walking the screen once the message is there. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py C13`, which also writes the
// transcript.
//
// No test in this file is retried by the runner, so a wrong reading on a
// first attempt cannot be hidden by a retry that passes. A walk retries
// itself only when it was cut short before the end of the screen with
// every stop right so far (runWalks and judgeWalk in c13_vo_walks.js); a
// wrong stop, or a walk that reached the end with any expected stop not
// read, fails for good, and every try is logged. The walks are taken with
// walkToEndWitnessed and judged through judgeShownWalk: the principal's
// decision of 2026-12-03 on a final "end of group", applied on every walk
// by the owner's decision of 2026-12-15 (choice A), with its end witness
// logged on a row of its own (c13_vo_walks.js).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import {
  activateBrowser, assertCaptureIsLive, heardAfter, waitUntilQuiet, walkToEndWitnessed,
} from './vo_helpers.js';
import {
  SHOWN_SLUGS, judgeAfterAction, judgeShownWalk, runWalks, shownWalk, walkRecord,
} from './c13_vo_walks.js';

test.describe.configure({ retries: 0 });

// slug -> what must be announced once the button is pressed, or what must
// not be.
const ANNOUNCED = {
  'good-action': { must: 'Message archived' },
  'good-message': { must: 'Draft saved' },
  'good-banner': { must: 'You are offline.' },
  // The defects of these two are in time, not in what is announced.
  'bad-action-times-out': { must: 'Message archived' },
  'bad-only-in-message': { must: 'Booked. Code: K7Q2' },
  // A banner put in the page is not a live region (FL-295).
  'bad-inline-banner': { mustNot: 'offline' },
};

// slug -> the message's action, pressed after the announcement, and what
// the example's result line then says. Recorded, not judged (FL-297;
// docs/specs/C13-snackbar.md, section 7): whether VoiceOver in Chromium
// says what the action did after Enter varied between recordings, so the
// row logs every phrase heard and asserts nothing about it or about Back.
// It fails only on a stale phrase before the press, an empty capture, an
// action that did not act, or a capture that is not live after it
// (judgeAfterAction, assertCaptureIsLive).
const DONE = {
  'good-action': { action: 'Undo', said: 'Archive undone. Archived: 0' },
  'good-banner': { action: 'Go online', said: 'You are online.' },
  'bad-inline-banner': { action: 'Go online', said: 'You are online.' },
};

const show = (page, slug) => page.locator(`[flt-semantics-identifier="c13-${slug}-show"]`);

/** Opens the example and puts keyboard focus, and VoiceOver, on its button. */
async function openAtButton(page, browserName, slug) {
  await page.goto(`/#/t/C13/${slug}`, { waitUntil: 'load' });
  await expect(show(page, slug)).toBeVisible();
  await page.waitForTimeout(600);
  await activateBrowser(browserName);
  await page.bringToFront();
  // A real click puts keyboard focus in the page; then onto the button.
  await page.getByRole('heading', { name: 'Example', level: 2 }).click();
  await show(page, slug).focus();
  return waitUntilQuiet(page);
}

for (const [slug, { must, mustNot }] of Object.entries(ANNOUNCED)) {
  test(`voiceover announces ${slug}`, async ({ page, voiceOver, browserName }) => {
    // Playwright's WebKit build passes no live region changes to VoiceOver
    // (I12's spec: a plain HTML live region is silent there too).
    test.skip(browserName === 'webkit', 'WebKit test build does not announce live regions');
    expect(voiceOver).toBeTruthy();
    const quiet = await openAtButton(page, browserName, slug);
    // No stale phrase: what VoiceOver last said before the press must not
    // already be the message (heardAfter also leaves that phrase out).
    if (must) expect(quiet, `${slug}: the phrase before the press`).not.toContain(must);
    const heard = await heardAfter(page, () => page.keyboard.press('Enter'), quiet, 6000);
    console.log(`C13VO ${browserName} ${slug}-announced | ${heard.join(' / ') || '(nothing)'}`);
    // The button acted: the page's line changed.
    await expect(page.locator(`[flt-semantics-identifier="c13-${slug}-count"]`)).not.toHaveText(/: 0$|online$/);
    // Silence counts only if capture is still working.
    if (mustNot) await assertCaptureIsLive(page, voiceOver);
    const all = heard.join(' | ');
    if (must) expect(all, slug).toContain(must);
    if (mustNot) expect(all, slug).not.toContain(mustNot);
    const done = DONE[slug];
    if (!done) return;
    // Keyboard focus, and VoiceOver, on the action; then Enter.
    await page.getByRole('button', { name: done.action, exact: true }).focus();
    const before = await waitUntilQuiet(page);
    const after = await heardAfter(page, () => page.keyboard.press('Enter'), before, 6000);
    const row = `${slug}-after-${done.action === 'Undo' ? 'undo' : 'go-online'}-recorded`;
    console.log(`C13VO ${browserName} ${row} | ${after.join(' / ') || '(nothing)'}`);
    const { verdict, reason } = judgeAfterAction(before, after, done.said);
    expect(verdict, `${slug}: ${reason}`).toBe('recorded');
    // The action acted: the page's line changed back.
    await expect(page.locator(`[flt-semantics-identifier="c13-${slug}-count"]`)).toHaveText(/: 0$|online$/);
    // The capture is live after the six seconds.
    await assertCaptureIsLive(page, voiceOver);
  });
}

for (const slug of SHOWN_SLUGS) {
  test(`voiceover reads ${slug} with its message shown`, async ({ page, voiceOver, browserName }) => {
    expect(voiceOver).toBeTruthy();
    // Each browser's list is exact: they differ at Close (c13_vo_walks.js).
    const whole = shownWalk(slug, browserName);
    await openAtButton(page, browserName, slug);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    const { verdict, reason, walks } = await runWalks(
      () => walkToEndWitnessed(page, voiceOver, browserName, 40),
      (stops, reachedEnd, taken) => judgeShownWalk(taken, slug, whole),
      {
        log: (walk, stops, judged, taken) => {
          for (const line of walkRecord(browserName, slug, walk, taken, judged)) console.log(line);
        },
      });
    if (slug === 'good-action') {
      // A diagnostic, judged by nobody: whether Close's tooltip was shown
      // when the walk ended. While it is shown, the tree names Close
      // "Close Close" (FL-249; docs/specs/C13-snackbar.md, section 7). Read
      // once, after the walk, not at Close's stop. It was shown in both
      // browsers in the second recording.
      const owns = await page.evaluate(() => [...document.querySelectorAll('flt-semantics[role="button"]')]
        .filter((e) => e.textContent.trim() === 'Close' && e.hasAttribute('aria-owns')).length);
      console.log(`C13VO ${browserName} ${slug}-close-tooltip-after-walk | ${owns ? 'shown' : 'not shown'}`);
    }
    expect(verdict, `${slug}, walk ${walks}: ${reason}`).toBe('complete');
  });
}
