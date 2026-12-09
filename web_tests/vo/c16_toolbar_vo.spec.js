// L4 on web for C16 Toolbar: what VoiceOver on macOS says on the toolbar's
// buttons, on its moves through them and past them, and on the move back
// to what comes before them. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through `python3 tool/voiceover_web.py
// C16`, which also writes the transcript.
//
// Where the buttons take DOM focus (KEYBOARD), VoiceOver's cursor is put on
// Copy by giving it focus, and the walk goes forward with VO-Right; then
// Copy is given focus again and the walk goes back once with VO-Left. In
// bad-no-keyboard no button can take focus (its defect), so the cursor is
// put on Save and the walk goes back with VO-Left until Copy is read, at
// most eight moves, and once more. Judged in c16_vo_walks.js.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, withAttempt } from './vo_helpers.js';
import {
  KEYBOARD, buttonsIn, judgeBack, judgeStart, judgeWalk, newPhrases, records,
} from './c16_vo_walks.js';

const all = ['good-material', 'good-widgets', 'bad-unnamed', 'bad-no-keyboard'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c16-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase every 200 ms for `ms`
 * milliseconds and returns the new phrases (newPhrases in c16_vo_walks.js).
 * Every read throws if VoiceOver cannot be read.
 */
async function heardAfter(page, action, ms = 3000) {
  const before = tidy(await lastPhrase());
  await action();
  const observations = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    observations.push(tidy(await lastPhrase()));
    await page.waitForTimeout(200);
  }
  return newPhrases(before, observations);
}

for (const slug of all) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    await page.goto(`/#/t/C16/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'pressed')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const keyboard = KEYBOARD.includes(slug);
    // VoiceOver's cursor follows DOM focus.
    const start = await heardAfter(page, () => control(page, slug, keyboard ? 'copy' : 'save').focus(), 3000);
    await waitUntilQuiet(page, 2000, 10000);
    const moves = [];
    if (keyboard) {
      for (let i = 0; i < 3; i++) moves.push(await heardAfter(page, () => voiceOver.next(), 1500));
      await heardAfter(page, () => control(page, slug, 'copy').focus(), 2000);
      await waitUntilQuiet(page, 2000, 10000);
    } else {
      for (let i = 0; i < 8; i++) {
        const move = await heardAfter(page, () => voiceOver.previous(), 1500);
        moves.push(move);
        if (move.some((p) => buttonsIn(p).includes('Copy'))) break;
      }
    }
    const back = await heardAfter(page, () => voiceOver.previous(), 1500);
    const onStart = judgeStart(slug, start);
    const walk = judgeWalk(slug, moves);
    const onBack = judgeBack(slug, back);
    // Each record carries its attempt, so that tool/voiceover_web.py keeps
    // every retried attempt and fails the run on any complete capture
    // judged wrong.
    for (const line of records(browserName, slug, { start, onStart, moves, walk, back, onBack })) {
      console.log(withAttempt(line, test.info().retry));
    }
    expect(onStart.verdict, `${slug}: where the walk starts: ${onStart.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: the moves: ${walk.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: back from Copy: ${onBack.reason}`).toBe('right');
  });
}
