// L4 on web for C08 Modal dialog: what VoiceOver on macOS says when each
// example's dialog opens with VoiceOver's own activation, whether
// VoiceOver's moves stay in the dialog, and what happens when a VoiceOver
// user presses Escape. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through
// `python3 tool/voiceover_web.py C08`, which also writes the transcript.
//
// VoiceOver on macOS has no dismiss gesture of its own; its user presses
// Escape on the keyboard, which VoiceOver passes to the page (I08). The key
// is pressed through the system here, as a person's is.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, cursorBounds, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import {
  GROUP, abortedRecord, enterGroup, escapeRecord, groupNotEntered, judgeOpening, judgeWalk, movesRecord, newPhrases,
  openedRecord,
  walkSoFar,
} from './c08_vo_walks.js';

const ALL = ['good-material', 'bad-unnamed', 'bad-focus-left-behind', 'bad-overlay'];
// The examples whose dialog Escape closes when it is pressed as soon as the
// dialog is open (the tree spec, web_tests/c08_modal_dialog.spec.js).
const ESCAPE_CLOSES = ['good-material', 'bad-unnamed'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c08-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * The wait between reads of VoiceOver's last phrase: 50 ms, not 200. Only
 * the last phrase can be read, so a phrase replaced within one wait is
 * lost: at 200 ms C14's recording of 2026-12-10 missed a short "Dismiss
 * menu" after Escape, and a whole phrase on Sort, until its captures read
 * every 50 ms (docs/waves/wave-7.md). Every capture here may have to hear
 * one: an announcement replaced by the next as the dialog opens, a move's
 * phrase, or what follows Escape.
 */
const READ_EVERY_MS = 50;

/**
 * Runs `action`, then reads VoiceOver's last phrase every READ_EVERY_MS for
 * `ms` milliseconds and returns the new phrases (newPhrases in
 * c08_vo_walks.js): the phrase from before the action is left out only
 * while it is unchanged, so a stale phrase cannot pass for one the action
 * caused, and a return to it after other speech is kept. Every read throws
 * if VoiceOver cannot be read. C08's own: the shared heardAfter in
 * vo_helpers.js is left as it is.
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

/** Whether the dialog is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'cancel').count()) === 1 && (await control(page, slug, 'copy').count()) === 1;

/**
 * Whether the dialog is closed on `slug`'s own screen: its buttons gone,
 * the count there and at `closedCount`, and DOM focus back on Share trip.
 * Waits up to five seconds for it.
 */
async function closed(page, slug, closedCount) {
  const read = async () => ({
    buttons: (await control(page, slug, 'cancel').count()) + (await control(page, slug, 'copy').count()),
    count: (await control(page, slug, 'count').count()) === 1 ? (await control(page, slug, 'count').textContent()).trim() : '(no count)',
    focus: await page.evaluate(() =>
      document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)'),
  });
  const ok = (r) => r.buttons === 0 && r.count === `Closed: ${closedCount}` && r.focus === `c08-${slug}-open`;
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
    await page.goto(`/#/t/C08/${slug}`, { waitUntil: 'load' });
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
    // In the two bad examples whose defect is Escape, it is pressed as soon
    // as the dialog is open, before any move: a move can put Flutter's
    // focus in the dialog. In the others, after the moves.
    const escape = () => heardAfter(page, () => voiceOver.press('Escape'), 3000);
    let escaped = ESCAPE_CLOSES.includes(slug) ? null : await escape();
    // VoiceOver's own moves from where it went: six, recorded. bad-overlay
    // has no dialog role, and VoiceOver offers its contents as a group, which
    // VO-Right passes over whole ("Share Ridge loop and 3 more items group",
    // first recording); its hint says to interact with the group to reach
    // the items, so the walk does that first (VO-Shift-Down), as a VoiceOver
    // user told so would, and what it says is part of the moves. An interact
    // that did not take, the cursor not gone inside the group, is tried
    // again, at most three times in all; a walk that never enters the group
    // ends incomplete, and the attempt fails (enterGroup in c08_vo_walks.js).
    const moves = [];
    const tries = [];
    // After each move, what judgeWalk would say whatever the moves still to
    // come say (walkSoFar) is held, so that a later failure cannot lose it.
    const move = async (step) => {
      const heard = await heardAfter(page, step, 1500);
      moves.push(...heard);
      const early = walkSoFar(opened, moves);
      if (early) log.hold('moves', movesRecord(browserName, slug, moves, early, tries));
      return heard;
    };
    if (GROUP.includes(slug)) {
      const entry = await enterGroup({
        interact: () => move(() => voiceOver.interact()), bounds: cursorBounds, onTry: (t) => tries.splice(0, tries.length, ...t),
      });
      if (!entry.entered) {
        const incomplete = groupNotEntered();
        log.print(movesRecord(browserName, slug, moves, incomplete, tries), 'moves');
        log.done();
        throw new Error(`${slug}: ${incomplete.reason}`);
      }
    }
    for (let i = 0; i < 6; i++) {
      await move(() => voiceOver.next());
    }
    const walk = judgeWalk(opened, moves);
    log.print(movesRecord(browserName, slug, moves, walk, tries), 'moves');
    if (escaped === null) escaped = await escape();
    const after = ESCAPE_CLOSES.includes(slug) ? await closed(page, slug, 1) : null;
    const stillShown = await shown(page, slug);
    log.print(escapeRecord(browserName, slug, escaped, stillShown, after));
    // Judged in c08_vo_walks.js, each phrase alone. The opening: something
    // from inside the dialog, nothing of the screen behind it, and the
    // dialog's name, named in good-material and bad-focus-left-behind and
    // not named in bad-unnamed or bad-overlay. The walk: the moves say
    // something, nothing of the screen behind is read (in no example,
    // bad-focus-left-behind included: the screen is out of the page's tree
    // there too, and its defect is Flutter's keyboard focus, not
    // VoiceOver's cursor), and the title as a heading, the message, Cancel
    // and Copy link are all read. What was heard and the verdicts are
    // logged together, one record per transcript row.
    expect(isShown, `${slug}: VoiceOver's activation shows the dialog`).toBe(true);
    expect(opened.length, `${slug}: VoiceOver said something when the dialog opened`).toBeGreaterThan(0);
    expect(opening.verdict, `${slug}: ${opening.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: ${walk.reason}`).toBe('right');
    if (ESCAPE_CLOSES.includes(slug)) {
      expect(after.ok, `${slug}: Escape closed the dialog, count 1, focus on Share trip: ${JSON.stringify(after)}`).toBe(true);
    } else {
      // The defect, with VoiceOver on: Escape as soon as the dialog is
      // open leaves it shown (read after the moves). The positive control, on the same page:
      // Cancel, activated with VoiceOver's own command, closes it.
      expect(stillShown, `${slug}: the dialog is still shown`).toBe(true);
      await control(page, slug, 'cancel').focus();
      await waitUntilQuiet(page, 2000, 10000);
      await voiceOver.act();
      await expect(control(page, slug, 'cancel')).toHaveCount(0);
    }
    log.done();
  });
}
