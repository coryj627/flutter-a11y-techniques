// L4 on web for C09 Alert and confirmation dialog: what VoiceOver on macOS
// says when each example's alert opens with VoiceOver's own activation of
// Delete photos (the alert's role, its name, and the button keyboard focus
// is put on), whether VoiceOver's moves stay in the alert and read all of
// it, and what happens when a VoiceOver user presses Escape. Needs
// Guidepup's setup and macOS automation permissions on the machine. Run
// through `python3 tool/voiceover_web.py C09`, which also writes the
// transcript.
//
// VoiceOver on macOS has no dismiss gesture of its own; its user presses
// Escape on the keyboard, which VoiceOver passes to the page (I08). The key
// is pressed through the system here, as a person's is.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import {
  ALL, abortedRecord, escapeRecord, judgeOpening, judgeWalk, mixedNotification, movesRecord, newPhrases, openedRecord,
  wrongSoFar,
} from './c09_vo_walks.js';

// The examples whose alert Escape closes, as Cancel (the tree spec,
// web_tests/c09_alert_dialog.spec.js); not bad-cupertino's (FL-440).
const ESCAPE_CLOSES = ['good-material', 'bad-unnamed', 'bad-focus-on-delete', 'bad-dialog-role'];

// The moves back (VO-Left) before the walk forward, where two are not
// enough to reach the title: focus starts one button further on.
const BACK = { 'bad-focus-on-delete': 3 };

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c09-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, not 200. Only
 * the last phrase can be read, so a phrase replaced within one wait is
 * lost: at 200 ms C14's recording of 2026-12-10 missed a short "Dismiss
 * menu" after Escape, and a whole phrase on Sort, until its captures read
 * every 50 ms (docs/waves/wave-7.md). Every capture here may have to hear
 * one: an announcement replaced by the next as the alert opens, a move's
 * phrase, or what follows Escape.
 */
const READ_EVERY_MS = 50;

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for
 * `ms` milliseconds and returns the new phrases (newPhrases in
 * c09_vo_walks.js): the phrase from before the action is left out only
 * while it is unchanged, so a stale phrase cannot pass for one the action
 * caused, and a return to it after other speech is kept. Every read throws
 * if VoiceOver cannot be read. As C08's.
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

/** Whether the alert is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'cancel').count()) === 1 && (await control(page, slug, 'delete').count()) === 1;

const text = async (page, slug, part) =>
  (await control(page, slug, part).count()) === 1 ? (await control(page, slug, part).textContent()).trim() : `(no ${part})`;

/**
 * Whether the alert is closed on `slug`'s own screen as Cancel closes it:
 * its buttons gone, "Deleted: 0" and "Cancelled: 1", and DOM focus back on
 * Delete photos. Waits up to five seconds for it.
 */
async function closed(page, slug) {
  const read = async () => ({
    buttons: (await control(page, slug, 'cancel').count()) + (await control(page, slug, 'delete').count()),
    counts: `${await text(page, slug, 'count')}, ${await text(page, slug, 'cancelled')}`,
    focus: await page.evaluate(() =>
      document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)'),
  });
  const ok = (r) => r.buttons === 0 && r.counts === 'Deleted: 0, Cancelled: 1' && r.focus === `c09-${slug}-open`;
  const end = Date.now() + 5000;
  let r = await read();
  while (!ok(r) && Date.now() < end) {
    await page.waitForTimeout(250);
    r = await read();
  }
  return { ok: ok(r), ...r };
}

// Each attempt's log (vo_attempts.js): an attempt that stops before it is
// done, a fixture's failure before the test began included, prints the
// records it holds and an aborted record, which tool/voiceover_web.py
// lists as incomplete. As C16's.
const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    // Each row is printed, with its attempt, as soon as it is complete. A
    // row judged before a later step that may fail, a read of the page or
    // the next move, is held until then, and printed if the attempt stops
    // there. tool/voiceover_web.py keeps every attempt and fails the run on
    // any complete capture judged wrong.
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C09/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'count')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await control(page, slug, 'open').focus();
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act(), 6000);
    const opening = judgeOpening(slug, opened);
    log.hold('opened', openedRecord(browserName, slug, opened, 'not read', opening));
    const isShown = await shown(page, slug);
    log.print(openedRecord(browserName, slug, opened, isShown, opening), 'opened');
    // bad-cupertino's defect is the keyboard: Escape is pressed as soon as
    // the alert is open, before any move. In the others, after the moves.
    const escape = () => heardAfter(page, () => voiceOver.press('Escape'), 3000);
    let escaped = ESCAPE_CLOSES.includes(slug) ? null : await escape();
    // VoiceOver's own moves through the alert: back far enough to reach the
    // title above the focused button (two from Cancel: the message, the
    // title; three from Delete in bad-focus-on-delete, whose first
    // recording stopped on the message after two), as C10 moves back in
    // its sheets, then six forward.
    const moves = [];
    // After each move, a walk already wrong whatever the moves still to
    // come say (wrongSoFar) is held, so that a later failure cannot lose it.
    const move = async (step) => {
      const heard = await heardAfter(page, step, 1500);
      moves.push(...heard);
      const early = !mixedNotification(opened, moves) && wrongSoFar(opened, moves);
      if (early) log.hold('moves', movesRecord(browserName, slug, moves, early));
      return heard;
    };
    for (let i = 0; i < (BACK[slug] ?? 2); i++) await move(() => voiceOver.previous());
    for (let i = 0; i < 6; i++) await move(() => voiceOver.next());
    const walk = judgeWalk(opened, moves);
    log.print(movesRecord(browserName, slug, moves, walk), 'moves');
    if (escaped === null) escaped = await escape();
    const after = ESCAPE_CLOSES.includes(slug) ? await closed(page, slug) : null;
    const stillShown = await shown(page, slug);
    log.print(escapeRecord(browserName, slug, escaped, stillShown, after));
    // Judged in c09_vo_walks.js, each phrase alone. The opening: something
    // from inside the alert and nothing of the screen behind; in
    // good-material and bad-focus-on-delete the measured opening, the
    // alert named from its content and then its inner group (FL-721); the role (an alert dialog, a dialog in
    // bad-dialog-role); the name (the title in bad-dialog-role, none in
    // bad-unnamed, not the title in bad-cupertino); and the focused button
    // (Cancel, Delete in bad-focus-on-delete, none in bad-cupertino). The
    // walk: the moves say something, nothing of the screen behind is read,
    // and the title as a heading, the message, Cancel and Delete are all
    // read. What was heard and the verdicts are logged together, one record
    // per transcript row.
    expect(isShown, `${slug}: VoiceOver's activation shows the alert`).toBe(true);
    expect(opened.length, `${slug}: VoiceOver said something when the alert opened`).toBeGreaterThan(0);
    expect(opening.verdict, `${slug}: ${opening.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: ${walk.reason}`).toBe('right');
    if (ESCAPE_CLOSES.includes(slug)) {
      expect(after.ok, `${slug}: Escape closed the alert as Cancel, focus on Delete photos: ${JSON.stringify(after)}`).toBe(true);
    } else {
      // The defect, with VoiceOver on: Escape as soon as the alert is open
      // leaves it shown (read after the moves). The positive control, on
      // the same page: Cancel, activated with VoiceOver's own command,
      // closes it.
      expect(stillShown, `${slug}: the alert is still shown`).toBe(true);
      await control(page, slug, 'cancel').focus();
      await waitUntilQuiet(page, 2000, 10000);
      await voiceOver.act();
      await expect(control(page, slug, 'cancel')).toHaveCount(0);
    }
    log.done();
  });
}
