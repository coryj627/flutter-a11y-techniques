// L4 on web for C11 Popover: what VoiceOver on macOS says on Difficulty,
// when the popover opens with VoiceOver's own activation, on VoiceOver's
// moves through it, and when a VoiceOver user presses Escape. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py C11`, which also writes the
// transcript.
//
// Escape is not one of VoiceOver's commands (they start with Control and
// Option), so VoiceOver passes it to the page; it is pressed through the
// system here, as a person's is.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, withAttempt } from './vo_helpers.js';
import {
  FOCUS_MOVES, STATE, abortedRecord, buttonRecord, escapeRecord, judgeButton, judgeOpening, judgeReturn, judgeWalk,
  movesRecord, newPhrases, openedRecord,
} from './c11_vo_walks.js';

const all = ['good-material', 'good-widgets', 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c11-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, not 200. Only
 * the last phrase can be read, so a phrase replaced within one wait is
 * lost: at 200 ms C14's recording of 2026-12-10 missed a short "Dismiss
 * menu" after Escape, and a whole phrase on Sort, until its captures read
 * every 50 ms (docs/waves/wave-7.md). Every capture here may have to hear
 * one: Difficulty's state, an announcement replaced by the next as the
 * popover opens, a move's phrase, or what follows Escape.
 */
const READ_EVERY_MS = 50;

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for
 * `ms` milliseconds and returns the new phrases (newPhrases in
 * c11_vo_walks.js): the phrase from before the action is left out only
 * while it is unchanged, so a stale phrase cannot pass for one the action
 * caused, and a return to it after other speech is kept. Every read throws
 * if VoiceOver cannot be read.
 */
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

/** The part of the example that has DOM focus, or "(none)". */
const focusOn = (page, slug) =>
  page.evaluate((prefix) => {
    const id = document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    return id?.startsWith(prefix) ? id.slice(prefix.length) : '(none)';
  }, `c11-${slug}-`);

const shown = async (page, slug) => (await control(page, slug, 'popover').count()) === 1;

/**
 * Whether the popover is closed on `slug`'s own screen: gone, the count
 * there and at `closedCount`, and DOM focus back on Difficulty. Waits up to
 * five seconds. A page that shows nothing of the example cannot pass.
 */
async function closed(page, slug, closedCount) {
  const read = async () => ({
    popover: await control(page, slug, 'popover').count(),
    count: (await control(page, slug, 'count').count()) === 1 ? (await control(page, slug, 'count').textContent()).trim() : '(no count)',
    focus: await focusOn(page, slug),
  });
  const ok = (r) => r.popover === 0 && r.count === `Closed: ${closedCount}` && r.focus === 'open';
  const end = Date.now() + 5000;
  let r = await read();
  while (!ok(r) && Date.now() < end) {
    await page.waitForTimeout(250);
    r = await read();
  }
  return { ok: ok(r), ...r };
}

// The walk under way, so that afterEach can tell an attempt that stopped
// before it was done (a read that failed, a timeout, a check of the page
// that failed) from one that ended, and print an aborted record for it:
// tool/voiceover_web.py lists that attempt as incomplete. As C16's.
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
    // Each row is printed, with its attempt, as soon as it is complete,
    // before the next step, which may fail; tool/voiceover_web.py keeps
    // every attempt and fails the run on any complete capture judged wrong.
    const print = (line) => console.log(withAttempt(line, current.attempt));
    await page.goto(`/#/t/C11/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'count')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    // Difficulty, before it is activated: VoiceOver's cursor follows DOM focus.
    const button = await heardAfter(page, () => control(page, slug, 'open').focus(), 3000);
    const onButton = judgeButton(slug, button);
    print(buttonRecord(browserName, slug, button, onButton));
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act(), 6000);
    const isShown = await shown(page, slug);
    const focus = await focusOn(page, slug);
    const expanded = await control(page, slug, 'open').getAttribute('aria-expanded');
    const opening = judgeOpening(slug, opened);
    print(openedRecord(browserName, slug, opened, { isShown, focus, expanded }, opening));
    // VoiceOver's own moves through the popover, a second and a half each.
    // Where DOM focus went to Close, back from it to the text and the
    // heading (VO-Left); in bad-tab-skips, on from Difficulty to the heading
    // and the text (VO-Right), and not on to Close, where VoiceOver's
    // cursor would move DOM focus and change what Escape does.
    // Each move's phrases are kept apart, and judged alone (judgeWalk).
    const moves = [];
    for (let i = 0; i < 2; i++) {
      moves.push(await heardAfter(page, () => (FOCUS_MOVES.includes(slug) ? voiceOver.previous() : voiceOver.next()), 1500));
    }
    const walk = judgeWalk(slug, opened, moves);
    print(movesRecord(browserName, slug, moves, walk));
    const escaped = await heardAfter(page, () => voiceOver.press('Escape'), 3000);
    const after = await closed(page, slug, 1);
    // Judged in c11_vo_walks.js, each phrase alone, and logged with what was
    // heard, one record per transcript row, each printed above as soon as it
    // was judged.
    const back = judgeReturn(slug, escaped);
    print(escapeRecord(browserName, slug, escaped, after, back));
    expect(isShown, `${slug}: VoiceOver's activation shows the popover`).toBe(true);
    // Where DOM focus went, which VoiceOver's cursor follows.
    expect(focus, `${slug}: DOM focus once the popover opened`).toBe(FOCUS_MOVES.includes(slug) ? 'close' : 'open');
    expect(expanded, `${slug}: aria-expanded with the popover shown`).toBe(STATE.includes(slug) ? 'true' : null);
    expect(onButton.verdict, `${slug}: on Difficulty: ${onButton.reason}`).toBe('right');
    expect(opening.verdict, `${slug}: as it opened: ${opening.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: the moves: ${walk.reason}`).toBe('right');
    expect(back.verdict, `${slug}: after Escape: ${back.reason}`).toBe('right');
    // Escape closes the popover in every example, and puts focus back on
    // Difficulty.
    expect(after.ok, `${slug}: Escape closed the popover, count 1, focus on Difficulty: ${JSON.stringify(after)}`).toBe(true);
    current.done = true;
  });
}
