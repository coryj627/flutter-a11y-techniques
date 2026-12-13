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
  KEYBOARD, abortedRecord, backRecord, backWalkStep, isBackFromCopy, judgeBack, judgeMove, judgeStart, judgeWalkAtLimit, movesRecord, newPhrases,
  startRecord, unsettledBack, walkSettled,
} from './c16_vo_walks.js';

const all = ['good-material', 'good-widgets', 'bad-unnamed', 'bad-no-keyboard'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c16-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, not 200. Only
 * the last phrase can be read, so a phrase replaced within one wait is
 * lost: at 200 ms C14's recording of 2026-12-10 missed a short "Dismiss
 * menu" after Escape, and a whole phrase on Sort, until its captures read
 * every 50 ms (docs/waves/wave-7.md). Every capture here may have to hear
 * one: a button's name said apart from its role, a move's phrase, or the
 * group's name on the move back.
 */
const READ_EVERY_MS = 50;

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for
 * `ms` milliseconds and returns the new phrases (newPhrases in
 * c16_vo_walks.js). Every read throws if VoiceOver cannot be read.
 */
async function heardAfter(page, action, ms = 3000) {
  return (await captureAfter(page, action, ms)).phrases;
}

/**
 * As heardAfter, and also `before`: the phrase VoiceOver had said just
 * before `action`, the one newPhrases compares the reads against, so that
 * a repeated announcement it drops can be told from one never said.
 */
async function captureAfter(page, action, ms = 3000) {
  const before = tidy(await lastPhrase());
  await action();
  const observations = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    observations.push(tidy(await lastPhrase()));
    await page.waitForTimeout(READ_EVERY_MS);
  }
  return { before, phrases: newPhrases(before, observations) };
}

// The walk under way, so that afterEach can tell an attempt that stopped
// before its last row (a read that failed, a timeout) from one that ended,
// and print an aborted record for it: tool/voiceover_web.py lists that
// attempt as incomplete (Codex, round 3 of C16).
let current = null;
test.afterEach(async ({}, testInfo) => {
  if (current && !current.done) {
    const why = testInfo.error?.message ?? `the test ${testInfo.status}`;
    console.log(withAttempt(abortedRecord(current.browserName, current.slug, why), current.attempt));
  }
  current = null;
});

for (const slug of all) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    current = { browserName, slug, attempt: test.info().retry, done: false };
    await page.goto(`/#/t/C16/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'pressed')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const keyboard = KEYBOARD.includes(slug);
    // Each row is judged and printed, with its attempt, as soon as its
    // capture is complete, before the next step, which may fail; an attempt
    // that stops before its last row prints an aborted record, in afterEach
    // (Codex, round 3 of C16).
    // tool/voiceover_web.py keeps every attempt and fails the run on any
    // complete capture judged wrong.
    const print = (line) => console.log(withAttempt(line, current.attempt));
    // VoiceOver's cursor follows DOM focus.
    // The phrase said before focus is kept with the start: if it is the
    // control's own announcement, the capture dropped it as a repeat.
    const { before, phrases: start } = await captureAfter(page, () => control(page, slug, keyboard ? 'copy' : 'save').focus(), 3000);
    const onStart = judgeStart(slug, start, before);
    print(startRecord(browserName, slug, start, onStart, before));
    await waitUntilQuiet(page, 2000, 10000);
    // Each move is judged as soon as it is captured: a wrong one is printed
    // at once, as a moves row judged wrong, before the next capture can
    // fail; the full moves row below replaces it in the transcript's table,
    // and the tool counts a wrong from either (Codex, round 4 of C16).
    const moves = [];
    const capture = async (step) => {
      const move = await heardAfter(page, step, 1500);
      const judged = judgeMove(slug, moves.length, move, moves);
      moves.push(move);
      if (judged.verdict === 'wrong' && !judged.notification) print(movesRecord(browserName, slug, moves, judged));
      return move;
    };
    // Back from Save in bad-no-keyboard: the walk stops only once a clean
    // Copy has been read (backWalkStep). Where a notification spoiled a
    // move that may have reached Copy, the next capture is either Copy or,
    // if the spoiled move was on Copy, the move back from it, the note's
    // title (isBackFromCopy); a walk that cannot settle ends incomplete
    // (Codex, round 7 of C16).
    let back = null;
    if (keyboard) {
      for (let i = 0; i < 3; i++) await capture(() => voiceOver.next());
    } else {
      for (let i = 0; i < 8 && backWalkStep(slug, moves) !== 'done'; i++) {
        const phrases = await heardAfter(page, () => voiceOver.previous(), 1500);
        if (isBackFromCopy(slug, moves, phrases)) {
          back = phrases;
          break;
        }
        const judged = judgeMove(slug, moves.length, phrases, moves);
        moves.push(phrases);
        if (judged.verdict === 'wrong' && !judged.notification) print(movesRecord(browserName, slug, moves, judged));
      }
    }
    // At the move limit with no clean Copy and no move back recognised,
    // the walk did not settle: it ends incomplete, and no further step is
    // judged as the move back from Copy (Codex, round 8 of C16).
    const settled = walkSettled(slug, moves, back);
    const walk = judgeWalkAtLimit(slug, moves, back);
    print(movesRecord(browserName, slug, moves, walk));
    if (keyboard) {
      await heardAfter(page, () => control(page, slug, 'copy').focus(), 2000);
      await waitUntilQuiet(page, 2000, 10000);
    }
    if (settled) back ??= await heardAfter(page, () => voiceOver.previous(), 1500);
    const onBack = settled ? judgeBack(slug, back) : unsettledBack();
    print(backRecord(browserName, slug, back ?? [], onBack));
    current.done = true;
    expect(onStart.verdict, `${slug}: where the walk starts: ${onStart.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: the moves: ${walk.reason}`).toBe('right');
    expect(onBack.verdict, `${slug}: back from Copy: ${onBack.reason}`).toBe('right');
  });
}
