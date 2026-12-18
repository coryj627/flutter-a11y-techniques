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
import {
  DATE_TITLE, TIME_TITLE, abortedRecord, judgeFirst, judgeOpening, judgeUnannounced, judgeWalk, judgedRecord, newPhrases, plainRecord,
} from './f16_vo_walks.js';

const byId = (page, id) => page.locator(`[flt-semantics-identifier="${id}"]`);
const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/** The wait between reads of VoiceOver's last phrase (docs/waves/wave-7.md). */
const READ_EVERY_MS = 50;

/** Runs `action`, then reads VoiceOver's last phrase every 50 ms for `ms`; returns the new phrases. */
async function heardAfter(page, action, ms = 4000) {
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

const begin = keepAttempts(test, abortedRecord);

test('voiceover reads good-date', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'good-date');
  await start(page, browserName, 'good-date', 'f16-good-date-open');
  const opener = byId(page, 'f16-good-date-open');
  const onOpener = await heardAfter(page, () => opener.focus(), 3000);
  log.print(judgedRecord(browserName, 'good-date-open', onOpener, '', judgeFirst('good-date-open', onOpener)));
  await waitUntilQuiet(page, 2000, 10000);
  const opened = await heardAfter(page, () => voiceOver.act(), 6000);
  const shown = await waitShown(page, true);
  log.print(judgedRecord(browserName, 'good-date-opened', opened, `shown: ${shown}`, judgeOpening(DATE_TITLE, opened)));
  expect(shown).toBe(true);
  const moves = [];
  for (let i = 0; i < 6; i++) moves.push(...await heardAfter(page, () => voiceOver.next(), 1500));
  log.print(judgedRecord(browserName, 'good-date-moves', moves, '', judgeWalk('good-date-moves', moves)));
  // The year button, which the moves forward from Switch to input passed
  // over (FL-678): VoiceOver's cursor put on it reads it, the positive
  // control; then two moves back from Previous month, the control after it
  // in the DOM, pass over it again.
  await waitUntilQuiet(page, 1500, 8000);
  const year = page.getByRole('button', { name: 'Select year January 2027', exact: true });
  const onYear = await heardAfter(page, () => year.focus(), 3000);
  log.print(judgedRecord(browserName, 'good-date-year', onYear, '', judgeFirst('good-date-year', onYear)));
  await waitUntilQuiet(page, 1500, 8000);
  await heardAfter(page, () => page.getByRole('button', { name: 'Previous month', exact: true }).focus(), 2500);
  await waitUntilQuiet(page, 1500, 8000);
  const back = [];
  for (let i = 0; i < 2; i++) back.push(...await heardAfter(page, () => voiceOver.previous(), 2000));
  log.print(judgedRecord(browserName, 'good-date-back', back, '', judgeWalk('good-date-back', back)));
  for (const [key, name] of [['good-date-chosen', '15, Friday, January 15, 2027'], ['good-date-today', '12, Tuesday, January 12, 2027, Today']]) {
    const day = page.getByRole('button', { name, exact: true });
    const heard = await heardAfter(page, () => day.focus(), 3000);
    log.print(judgedRecord(browserName, key, heard, '', judgeFirst(key, heard)));
    await waitUntilQuiet(page, 1500, 8000);
  }
  const escaped = await heardAfter(page, () => voiceOver.press('Escape'), 3000);
  const closed = !(await waitShown(page, false));
  const focus = await page.evaluate(() =>
    document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)');
  log.print(plainRecord(browserName, 'good-date-escape', escaped, `closed: ${closed}; focus on ${focus}`));
  expect(closed).toBe(true);
  log.done();
});

test('voiceover reads good-time', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'good-time');
  await start(page, browserName, 'good-time', 'f16-good-time-open');
  const opener = byId(page, 'f16-good-time-open');
  const onOpener = await heardAfter(page, () => opener.focus(), 3000);
  log.print(judgedRecord(browserName, 'good-time-open', onOpener, '', judgeFirst('good-time-open', onOpener)));
  await waitUntilQuiet(page, 2000, 10000);
  const opened = await heardAfter(page, () => voiceOver.act(), 6000);
  const shown = await waitShown(page, true);
  log.print(judgedRecord(browserName, 'good-time-opened', opened, `shown: ${shown}`, judgeUnannounced(opened)));
  expect(shown).toBe(true);
  await waitUntilQuiet(page, 1500, 8000);
  const hour = page.locator('input[type=range]').first();
  const onHour = await heardAfter(page, () => hour.focus(), 3000);
  log.print(judgedRecord(browserName, 'good-time-hour', onHour, '', judgeFirst('good-time-hour', onHour)));
  log.done();
});

test('voiceover reads bad-read-only-field', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'bad-read-only-field');
  await start(page, browserName, 'bad-read-only-field', 'f16-bad-read-only-field-field');
  const field = page.getByRole('textbox', { name: 'Departure date' });
  const onField = await heardAfter(page, () => field.focus(), 3000);
  log.print(judgedRecord(browserName, 'bad-read-only-field-field', onField, '',
    judgeFirst('bad-read-only-field-field', onField)));
  await waitUntilQuiet(page, 2000, 10000);
  // VoiceOver's activation of the field: recorded, with whether the picker
  // opened. The defect is the keyboard's, judged in the tree spec.
  const acted = await heardAfter(page, () => voiceOver.act(), 5000);
  const shown = await waitShown(page, true);
  log.print(plainRecord(browserName, 'bad-read-only-field-act', acted, `picker shown: ${shown}`));
  log.done();
});

test('voiceover reads bad-cupertino-wheel', async ({ page, voiceOver, browserName }) => {
  test.skip(browserName === 'webkit', 'measured in Chromium only');
  const log = begin(browserName, 'bad-cupertino-wheel');
  await start(page, browserName, 'bad-cupertino-wheel', 'f16-bad-cupertino-wheel-chosen');
  const month = page.locator('input[type=range]').first();
  const onMonth = await heardAfter(page, () => month.focus(), 3000);
  log.print(judgedRecord(browserName, 'bad-cupertino-wheel-month', onMonth, '',
    judgeFirst('bad-cupertino-wheel-month', onMonth)));
  void voiceOver;
  log.done();
});
