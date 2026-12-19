// L4 on web for F12 Stepper / spinbutton: what VoiceOver on macOS says on
// each example's step buttons, and after VoiceOver's own activation of
// Increase, which takes the value to its maximum and disables the button.
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py F12`, which also writes the
// transcript.
//
// VoiceOver's cursor is put on Decrease, then on Increase, by giving each
// DOM focus. Then VoiceOver's own activation (VO-Space) presses Increase:
// what it says over the next five seconds is read, with the value and
// where DOM focus went, which VoiceOver follows. Judged in f12_vo_walks.js.
// The value of a field is read last, by focusing it (FL-632).
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, assertCaptureIsLive, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import {
  ALL, FIELDS, abortedRecord, buttonRecord, judgeButton, newPhrases, recordStep,
} from './f12_vo_walks.js';

const part = (page, slug, name) => page.locator(`[flt-semantics-identifier="f12-${slug}-${name}"]`);
/** A step button: the element with the button role at or inside its identifier. */
const button = (page, slug, name) => part(page, slug, name).locator('xpath=descendant-or-self::*[@role="button"]').first();

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, in every
 * capture, as C14's and C16's. Only the last phrase can be read, so a
 * phrase replaced within one wait is lost; the shortest here, "Tickets:
 * 5", may be replaced at once by Decrease's announcement.
 */
const READ_EVERY_MS = 50;

/** Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for `ms`, and returns the new phrases. */
async function heardAfter(page, action, ms = 3000) {
  const before = tidy(await lastPhrase());
  await action();
  const observations = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    observations.push(tidy(await lastPhrase()));
    await page.waitForTimeout(READ_EVERY_MS);
  }
  return newPhrases(before, observations);
}

/** The part of the example with DOM focus, 'outside' for none of the page's content, or "(none)". */
const focusOn = (page, slug) =>
  page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    return id?.startsWith(prefix) ? id.slice(prefix.length) : '(none)';
  }, `f12-${slug}-`);

/**
 * The example's value: the number in "Tickets: N", or the field's
 * <input> value, which is the app's only once the field has had focus
 * (FL-632): so the field is given DOM focus to read it, after the capture
 * and after DOM focus was read.
 */
async function valueOf(page, slug) {
  if (!FIELDS.includes(slug)) return (await part(page, slug, 'value').textContent()).trim().replace(/^Tickets: /, '');
  const input = part(page, slug, 'field').locator('input');
  await input.focus();
  const end = Date.now() + 2000;
  let value = await input.inputValue();
  while (value === '' && Date.now() < end) {
    await page.waitForTimeout(100);
    value = await input.inputValue();
  }
  return value;
}

// Each attempt's log (vo_attempts.js), as C14's.
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/F12/${slug}`, { waitUntil: 'load' });
    await expect(part(page, slug, 'up')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const results = {};
    for (const which of ['down', 'up']) {
      const phrases = await heardAfter(page, () => button(page, slug, which).focus(), 3000);
      results[which] = judgeButton(slug, which, phrases);
      log.print(buttonRecord(browserName, slug, which, phrases, results[which]));
      await waitUntilQuiet(page, 2000, 10000);
    }
    const stepped = await heardAfter(page, () => voiceOver.act(), 5000);
    // The speech is judged and held before the page is read (recordStep):
    // a read that fails cannot hide a wrong capture.
    const step = await recordStep({
      browser: browserName, slug, phrases: stepped, log,
      readState: async () => {
        const focus = await focusOn(page, slug);
        return { value: await valueOf(page, slug), focus };
      },
    });
    // A second proof that capture is live, after the row that must not
    // hear the value.
    if (slug === 'bad-silent-value') await assertCaptureIsLive(page, voiceOver);
    expect(results.down.verdict, `${slug}: on Decrease: ${results.down.reason}`).toBe('right');
    expect(results.up.verdict, `${slug}: on Increase: ${results.up.reason}`).toBe('right');
    expect(step.verdict, `${slug}: after the activation: ${step.reason}`).toBe('right');
    log.done();
  });
}
