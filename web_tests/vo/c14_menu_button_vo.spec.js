// L4 on web for C14 Menu and menu button: what VoiceOver on macOS says on
// Sort, when the menu opens with VoiceOver's own activation, on the moves
// through the menu, and when a VoiceOver user presses Escape. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py C14`, which also writes the
// transcript.
//
// The moves: VoiceOver's own (VO-Right) in an anchor's menu, whose items
// follow Sort in the page; Tab in a PopupMenuButton's menu, where DOM focus
// is on no item and the arrow keys do nothing (FL-779, FL-780), and
// VoiceOver's cursor follows DOM focus. Escape is not one of VoiceOver's
// commands, so VoiceOver passes it to the page; it is pressed through the
// system here, as a person's is. Then VoiceOver's cursor is put on Share,
// the control before Sort, which must give fresh speech: the capture check,
// so that a capture that stopped cannot pass for silence after Escape.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet, withAttempt } from './vo_helpers.js';
import {
  ALL, AUTOFOCUS, POPUPS, abortedRecord, buttonRecord, escapeRecord, focusAfterEscape, judgeButton, judgeOpening,
  judgeReturn, judgeWalk, movesRecord, newPhrases, openedRecord,
} from './c14_vo_walks.js';

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c14-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, in every
 * capture. Only VoiceOver's last phrase can be read, so a short phrase
 * replaced within one wait is lost: at 200 ms the second attempt of
 * bad-popup-child's recording of 2026-12-10 heard only "Show menu" on
 * Sort, its whole phrase before it missed, and two of three attempts
 * missed the barrier's short "Dismiss menu" after Escape. The moves
 * through the menu, once read every 200 ms, may have to hear a short
 * phrase replaced by the next as well, an item's or the menu's.
 */
const READ_EVERY_MS = 50;

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS
 * for `ms` milliseconds, and returns the new phrases (newPhrases in
 * c14_vo_walks.js). Every read throws if VoiceOver cannot be read.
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

/** The part of the example that has DOM focus, 'outside' for none of the page's content, or "(none)". */
const focusOn = (page, slug) =>
  page.evaluate((prefix) => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === 'FLUTTER-VIEW') return 'outside';
    const id = e.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier');
    return id?.startsWith(prefix) ? id.slice(prefix.length) : '(none)';
  }, `c14-${slug}-`);

/** Whether the menu is shown: every one of its items is on the page. */
const shown = async (page, slug) => {
  for (const part of ['name', 'date', 'size']) {
    if ((await control(page, slug, part).count()) !== 1) return false;
  }
  return true;
};

/**
 * Whether the menu is closed on `slug`'s own screen: its items gone, the
 * status line there and unchanged, and DOM focus back on Sort, or where
 * focusAfterEscape allows. Waits up to
 * five seconds. A page that shows nothing of the example cannot pass.
 */
async function closed(page, slug) {
  const read = async () => ({
    // Every item: a menu that lost only some of them is not closed.
    items: (await control(page, slug, 'name').count()) + (await control(page, slug, 'date').count())
      + (await control(page, slug, 'size').count()),
    status: (await control(page, slug, 'status').count()) === 1 ? (await control(page, slug, 'status').textContent()).trim() : '(no status)',
    focus: await focusOn(page, slug),
  });
  const ok = (r) => r.items === 0 && r.status === 'Sorted by: Name' && focusAfterEscape(slug).includes(r.focus);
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

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    current = { browserName, slug, attempt: test.info().retry, done: false };
    // Each row is printed, with its attempt, as soon as it is complete,
    // before the next step, which may fail; tool/voiceover_web.py keeps
    // every attempt and fails the run on any complete capture judged wrong.
    const print = (line) => console.log(withAttempt(line, current.attempt));
    await page.goto(`/#/t/C14/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'status')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    // Sort, before it is activated: VoiceOver's cursor follows DOM focus.
    const button = await heardAfter(page, () => control(page, slug, 'open').focus(), 3000);
    const onButton = judgeButton(slug, button);
    print(buttonRecord(browserName, slug, button, onButton));
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act(), 6000);
    const isShown = await shown(page, slug);
    const focus = await focusOn(page, slug);
    const opening = judgeOpening(slug, opened);
    print(openedRecord(browserName, slug, opened, { isShown, focus }, opening));
    // The moves, a second and a half each, each move's phrases kept apart.
    const moves = [];
    for (let i = 0; i < 2; i++) {
      moves.push(await heardAfter(page, () => (POPUPS.includes(slug) ? voiceOver.press('Tab') : voiceOver.next()), 1500));
    }
    const walk = judgeWalk(slug, moves);
    print(movesRecord(browserName, slug, moves, walk));
    const escaped = await heardAfter(page, () => voiceOver.press('Escape'), 3000);
    const after = await closed(page, slug);
    const check = await heardAfter(page, () => control(page, slug, 'next').focus(), 3000);
    const back = judgeReturn(slug, escaped, { focus: after.focus, control: check });
    print(escapeRecord(browserName, slug, escaped, after, check, back));
    expect(isShown, `${slug}: VoiceOver's activation shows the menu`).toBe(true);
    // Where DOM focus went, which VoiceOver's cursor follows: the first
    // item (AUTOFOCUS), no item in a PopupMenuButton's menu (FL-780), or
    // Sort still (bad-no-autofocus, FL-778).
    const want = AUTOFOCUS.includes(slug) ? 'name' : POPUPS.includes(slug) ? 'outside' : 'open';
    expect(focus, `${slug}: DOM focus once the menu opened`).toBe(want);
    expect(onButton.verdict, `${slug}: on Sort: ${onButton.reason}`).toBe('right');
    expect(opening.verdict, `${slug}: as it opened: ${opening.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: the moves: ${walk.reason}`).toBe('right');
    expect(back.verdict, `${slug}: after Escape: ${back.reason}`).toBe('right');
    expect(after.ok, `${slug}: Escape closed the menu, nothing chosen, focus on ${focusAfterEscape(slug).join(' or ')}: ${JSON.stringify(after)}`).toBe(true);
    current.done = true;
  });
}
