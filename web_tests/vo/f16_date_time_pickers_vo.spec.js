// L4 on web for F16 Date and time pickers: what VoiceOver on macOS says on
// the button that opens each picker, as the picker opens with VoiceOver's
// own activation, on parts of the picker, on the read-only field and on a
// Cupertino wheel. Needs Guidepup's setup and macOS automation permissions
// on the machine. Run through `python3 tool/voiceover_web.py F16`, which
// also writes the transcript.
//
// VoiceOver's cursor is put on an element by giving the element focus, as
// C08's walk puts it on its button; what VoiceOver says then is read every
// 50 ms. Escape is not one of VoiceOver's commands, so VoiceOver passes it
// to the page; it is pressed through the system, as a person's is. Judged
// in f16_vo_walks.js, whole phrases.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { abortedRecord, walkRow } from './f16_vo_walks.js';

// Wrong is final (Codex, F16 round 2): every row goes through walkRow,
// which holds the row's verdict on every new phrase and as soon as its
// capture ends, and checks each observation of the page (shown, closed,
// focus) as it is read, before anything else is awaited. Every capture of
// speech is a row's, judged; nothing is captured anywhere else. Every await
// of this file is one of: a step before any row of the attempt (start), a
// wait for quiet between rows (after the row before was printed), the
// cursor put on Previous month (no row open, nothing captured), or inside
// walkRow.

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);

/** The wait between reads of VoiceOver's last phrase (docs/waves/wave-7.md). */
const READ_EVERY_MS = 50;

const pickerShown = async (page) =>
  (await page.getByRole('button', { name: 'OK', exact: true }).count()) === 1 &&
  (await page.getByRole('button', { name: 'Cancel', exact: true }).count()) === 1;

async function waitShown(page, shown) {
  const end = Date.now() + 5000;
  while ((await pickerShown(page)) !== shown && Date.now() < end) await page.waitForTimeout(200);
  return pickerShown(page);
}

/** Loads `slug`, puts keyboard focus in the page with a real click, and waits for VoiceOver to be quiet. */
async function start(page, browserName, slug, ready) {
  await page.goto(`/#/t/F16/${slug}`, { waitUntil: 'load' });
  await expect(byId(page, ready)).toBeVisible();
  await activateBrowser(browserName);
  await page.bringToFront();
  await page.getByRole('heading', { name: 'Example', level: 2 }).click();
  await waitUntilQuiet(page, 2000, 10000);
}

/** VoiceOver and the page, as walkRow reads them. */
const voice = (page) => ({ readPhrase: () => lastPhrase(), wait: () => page.waitForTimeout(READ_EVERY_MS) });

/** Runs row `key`: `actions`, each captured for `ms`, then `checks`. */
const rowOf = (page, browserName, log) => (key, actions, ms, checks = []) =>
  walkRow({ browser: browserName, key, log, ...voice(page), actions, ms, checks });

/** The picker shown, as an observation of walkRow. */
const shownCheck = (page) => ({ name: 'shown', want: true, read: () => waitShown(page, true) });

const begin = keepAttempts(test, abortedRecord);

test('voiceover reads good-date', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'good-date');
  const row = rowOf(page, browserName, log);
  await start(page, browserName, 'good-date', 'f16-good-date-open');
  await row('good-date-open', [() => byId(page, 'f16-good-date-open').focus()], 3000);
  await waitUntilQuiet(page, 2000, 10000);
  await row('good-date-opened', [() => voiceOver.act()], 6000, [shownCheck(page)]);
  await row('good-date-moves', Array.from({ length: 6 }, () => () => voiceOver.next()), 1500);
  // The year button, which the moves forward from Switch to input passed
  // over (FL-678): VoiceOver's cursor put on it reads it, the positive
  // control; then two moves back from Previous month, the control after it
  // in the DOM, pass over it again.
  await waitUntilQuiet(page, 1500, 8000);
  await row('good-date-year', [() => page.getByRole('button', { name: 'Select year January 2027', exact: true }).focus()], 3000);
  await waitUntilQuiet(page, 1500, 8000);
  // VoiceOver's cursor put on Previous month, its speech not captured: no
  // capture here goes unjudged (Codex, F16 round 2 addendum).
  await page.getByRole('button', { name: 'Previous month', exact: true }).focus();
  await waitUntilQuiet(page, 1500, 8000);
  await row('good-date-back', [() => voiceOver.previous(), () => voiceOver.previous()], 2000);
  for (const [key, name] of [['good-date-chosen', '15, Friday, January 15, 2027'], ['good-date-today', '12, Tuesday, January 12, 2027, Today']]) {
    await row(key, [() => page.getByRole('button', { name, exact: true }).focus()], 3000);
    await waitUntilQuiet(page, 1500, 8000);
  }
  // Escape: the picker closed, then focus back on its button, each checked
  // as it is read.
  await row('good-date-escape', [() => voiceOver.press('Escape')], 3000, [
    { name: 'closed', want: true, read: async () => !(await waitShown(page, false)) },
    {
      name: 'focus',
      want: 'f16-good-date-open',
      read: () => page.evaluate(() =>
        document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)'),
    },
  ]);
  log.done();
});

test('voiceover reads good-time', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'good-time');
  const row = rowOf(page, browserName, log);
  await start(page, browserName, 'good-time', 'f16-good-time-open');
  await row('good-time-open', [() => byId(page, 'f16-good-time-open').focus()], 3000);
  await waitUntilQuiet(page, 2000, 10000);
  await row('good-time-opened', [() => voiceOver.act()], 6000, [shownCheck(page)]);
  await waitUntilQuiet(page, 1500, 8000);
  await row('good-time-hour', [() => page.locator('input[type=range]').first().focus()], 3000);
  log.done();
});

test('voiceover reads bad-read-only-field', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'bad-read-only-field');
  const row = rowOf(page, browserName, log);
  await start(page, browserName, 'bad-read-only-field', 'f16-bad-read-only-field-field');
  await row('bad-read-only-field-field', [() => page.getByRole('textbox', { name: 'Departure date' }).focus()], 3000);
  await waitUntilQuiet(page, 2000, 10000);
  // VoiceOver's activation of the field is a click, which opens the picker;
  // the keyboard's defect is judged in the tree spec.
  await row('bad-read-only-field-act', [() => voiceOver.act()], 5000, [shownCheck(page)]);
  log.done();
});

test('voiceover reads bad-cupertino-wheel', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'bad-cupertino-wheel');
  const row = rowOf(page, browserName, log);
  await start(page, browserName, 'bad-cupertino-wheel', 'f16-bad-cupertino-wheel-chosen');
  await row('bad-cupertino-wheel-month', [() => page.locator('input[type=range]').first().focus()], 3000);
  void voiceOver;
  log.done();
});
