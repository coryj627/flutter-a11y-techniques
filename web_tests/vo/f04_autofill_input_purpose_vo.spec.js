// L4 on web for F04 Autofill and input purpose: what VoiceOver on macOS
// says at every stop of each example. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through `python3
// tool/voiceover_web.py F04`, which also writes the transcript.
//
// The walk starts on the Back button and moves forward with VO-Right to the
// end of the screen. After each move VoiceOver's last phrase is read every
// 50 ms for a second and a half, and every new phrase is kept: only the
// last phrase can be read, so a slower reader loses a short phrase that is
// replaced (docs/waves/wave-7.md). Judged in f04_vo_walks.js. Every attempt
// prints its record with its number and verdict, and an attempt that stops
// before its record prints an aborted one, so tool/voiceover_web.py keeps
// every attempt of a retried walk.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import {
  READ_EVERY_MS, activateBrowser, cursorBounds, lastPhrase, stopsToEnd, untilQuiet, withAttempt,
} from './vo_helpers.js';
import { SLUGS, abortedRecord, judgeWalk, newPhrases, record } from './f04_vo_walks.js';

/** How long each move is listened to. */
const LISTEN_MS = 1500;

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Moves VoiceOver forward once; the new phrases it said, and where it is.
 * On a text field VoiceOver follows the field's own speech at once with its
 * help message, which is then its last phrase, so the field's speech is
 * never the last phrase when it is read (F03's recordings, phraseForMove in
 * vo_logic.js). Guidepup's record of the same move, read straight after it,
 * has it, and is kept first when it is new; the reads that follow add
 * whatever else is said.
 */
async function move(page, voiceOver) {
  const before = tidy(await lastPhrase());
  await voiceOver.next();
  const logged = tidy(await voiceOver.lastSpokenPhrase());
  const reads = [logged];
  const end = Date.now() + LISTEN_MS;
  while (Date.now() < end) {
    reads.push(tidy(await lastPhrase()));
    await page.waitForTimeout(READ_EVERY_MS);
  }
  return { phrases: newPhrases(before, reads), position: await cursorBounds() };
}

let current = null;
test.afterEach(async ({}, testInfo) => {
  if (current && !current.done) {
    const why = testInfo.error?.message ?? `the test ${testInfo.status}`;
    console.log(withAttempt(abortedRecord(current.browserName, current.slug, why), current.attempt));
  }
  current = null;
});

for (const slug of SLUGS) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    current = { browserName, slug, attempt: test.info().retry, done: false };
    await page.goto(`/#/t/F04/${slug}`, { waitUntil: 'load' });
    await expect(page.locator(`[flt-semantics-identifier="f04-${slug}-count"]`)).toBeVisible();
    // Flutter attaches its text editing a moment after the tree appears.
    await page.waitForTimeout(600);
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page; then
    // focus, and with it VoiceOver's cursor, goes to Back.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await page.getByRole('button', { name: 'Back' }).focus();
    const { phrase, quiet } = await untilQuiet({
      read: lastPhrase, sleep: (ms) => page.waitForTimeout(ms), quietMs: 2000, limitMs: 10000 });
    if (!quiet) throw new Error(`VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "${phrase}"`);
    // stopsToEnd keeps a string per stop and ends the walk when two moves
    // in a row neither move the cursor nor say anything new; each stop's
    // phrases go through it as JSON ('' for none).
    const step = async () => {
      const { phrases, position } = await move(page, voiceOver);
      return { phrase: phrases.length ? JSON.stringify(phrases) : '', position };
    };
    const walk = await stopsToEnd(step, await cursorBounds(), 30);
    const stops = walk.stops.map((s) => (s ? JSON.parse(s) : []));
    const judged = judgeWalk(slug, stops, walk.reachedEnd);
    console.log(withAttempt(record(browserName, slug, stops, judged), current.attempt));
    current.done = true;
    expect(judged.verdict, `${slug}: ${judged.reason}`).toBe('right');
  });
}
