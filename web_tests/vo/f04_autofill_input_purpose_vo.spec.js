// L4 on web for F04 Autofill and input purpose: what VoiceOver on macOS
// says at every stop of each example. Needs Guidepup's setup and macOS
// automation permissions on the machine. Run through `python3
// tool/voiceover_web.py F04`, which also writes the transcript.
//
// The walk itself is walk() in f04_vo_walks.js, which is given every call
// it awaits, so that tool/test_voiceover_web_f04.py can fail each in turn.
// It starts on the Back button and moves forward with VO-Right to the end
// of the screen; after each move Guidepup's record of the move is read,
// then VoiceOver's last phrase every 50 ms for a second and a half, and
// every new phrase is kept: only the last phrase can be read, so a slower
// reader loses a short phrase that is replaced (docs/waves/wave-7.md). On a
// text field VoiceOver follows the field's own speech at once with its
// help, which is then its last phrase, so the field's speech is never the
// last phrase when it is read (F03's recordings, phraseForMove in
// vo_logic.js); Guidepup's record of the move has it. Every attempt prints
// its record with its number and verdict (keepAttempts, vo_attempts.js); a
// walk already wrong is held as soon as it is, so an attempt stopped later
// still prints its wrong record before its aborted one.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, cursorBounds, lastPhrase, untilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { SLUGS, abortedRecord, walk } from './f04_vo_walks.js';

const begin = keepAttempts(test, abortedRecord);

for (const slug of SLUGS) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    const log = begin(browserName, slug);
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
    const judged = await walk({
      browser: browserName, slug, log,
      readPhrase: lastPhrase,
      readLogged: () => voiceOver.lastSpokenPhrase(),
      next: () => voiceOver.next(),
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      position: cursorBounds,
    });
    expect(judged.verdict, `${slug}: ${judged.reason}`).toBe('right');
  });
}
