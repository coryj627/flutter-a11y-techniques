// L4 on web for C10 Bottom sheet: what VoiceOver on macOS says when each
// example's sheet opens with VoiceOver's own activation, whether
// VoiceOver's moves stay in the sheet, and what happens when a VoiceOver
// user presses Escape. Needs Guidepup's setup and macOS automation
// permissions on the machine. Run through
// `python3 tool/voiceover_web.py C10`, which also writes the transcript.
//
// VoiceOver on macOS has no dismiss gesture of its own; its user presses
// Escape on the keyboard, which VoiceOver passes to the page (I08). The key
// is pressed through the system here, as a person's is.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { ALL, HANDLED, NAMED, judgeOpening, judgeWalk, newPhrases, offersGroup, records } from './c10_vo_walks.js';

// The examples whose sheet Escape closes (the tree spec,
// web_tests/c10_bottom_sheet.spec.js).
const ESCAPE_CLOSES = ['good-material', 'good-cupertino', 'bad-unnamed'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c10-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase every 200 ms for `ms`
 * milliseconds and returns the new phrases (newPhrases in c10_vo_walks.js):
 * the phrase from before the action is left out only while it is unchanged,
 * so a stale phrase cannot pass for one the action caused, and a return to
 * it after other speech is kept. Every read throws if VoiceOver cannot be
 * read.
 */
async function heardAfter(page, action, ms = 4000) {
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

/** Whether the sheet is shown: its two buttons are on the page. */
const shown = async (page, slug) =>
  (await control(page, slug, 'distance').count()) === 1 && (await control(page, slug, 'length').count()) === 1;

/**
 * Whether the sheet is closed on `slug`'s own screen: its buttons gone, the
 * count there and at `closedCount`, and DOM focus back on Change order.
 * Waits up to five seconds for it.
 */
async function closed(page, slug, closedCount) {
  const read = async () => ({
    buttons: (await control(page, slug, 'distance').count()) + (await control(page, slug, 'length').count()),
    count: (await control(page, slug, 'count').count()) === 1 ? (await control(page, slug, 'count').textContent()).trim() : '(no count)',
    focus: await page.evaluate(() =>
      document.activeElement?.closest('[flt-semantics-identifier]')?.getAttribute('flt-semantics-identifier') ?? '(none)'),
  });
  const ok = (r) => r.buttons === 0 && r.count === `Closed: ${closedCount}` && r.focus === `c10-${slug}-open`;
  const end = Date.now() + 5000;
  let r = await read();
  while (!ok(r) && Date.now() < end) {
    await page.waitForTimeout(250);
    r = await read();
  }
  return { ok: ok(r), ...r };
}

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    await page.goto(`/#/t/C10/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'count')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await control(page, slug, 'open').focus();
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act(), 6000);
    const isShown = await shown(page, slug);
    // In the two bad examples whose defect is Escape, it is pressed as soon
    // as the sheet is open, before any move. In the others, after the moves.
    const escape = () => heardAfter(page, () => voiceOver.press('Escape'), 3000);
    let escaped = ESCAPE_CLOSES.includes(slug) ? null : await escape();
    // VoiceOver's own moves from where it went: eight, recorded, enough for
    // bad-persistent's three controls behind its sheet and the sheet's four
    // parts. Where VoiceOver says it is on a group whose items VO-Right
    // passes over whole, the walk interacts with it (VO-Shift-Down) once, as
    // VoiceOver's hint tells its user to, and what it says is part of the
    // moves (offersGroup in c10_vo_walks.js).
    const moves = [];
    let interacted = false;
    if (offersGroup(opened)) {
      moves.push(...(await heardAfter(page, () => voiceOver.interact(), 1500)));
      interacted = true;
    }
    // Where VoiceOver lands on the title inside a named sheet with the drag
    // handle, the handle is above it: two moves back (VO-Left) first, as a
    // VoiceOver user reading the whole sheet would, and the moves on read
    // the title again (the first recording landed on the title and the
    // moves on never reached the handle).
    if (NAMED.includes(slug) && HANDLED.includes(slug)) {
      for (let i = 0; i < 2; i++) moves.push(...(await heardAfter(page, () => voiceOver.previous(), 1500)));
    }
    for (let i = 0; i < 8; i++) {
      const heard = await heardAfter(page, () => voiceOver.next(), 1500);
      moves.push(...heard);
      if (!interacted && offersGroup(heard)) {
        moves.push(...(await heardAfter(page, () => voiceOver.interact(), 1500)));
        interacted = true;
      }
    }
    if (escaped === null) escaped = await escape();
    const after = ESCAPE_CLOSES.includes(slug) ? await closed(page, slug, 1) : null;
    const stillShown = await shown(page, slug);
    // Judged in c10_vo_walks.js, each phrase alone. The opening: the
    // dialog named by its title in the named examples, with something from
    // inside the sheet and nothing of the screen behind it; no dialog
    // announced in bad-unnamed and bad-persistent. The walk: the moves say
    // something, every part of the sheet is read, and nothing of the screen
    // behind in a modal sheet, while in bad-persistent the screen behind is
    // read, its defect. What was heard and the verdicts are logged
    // together, one record per transcript row.
    const opening = judgeOpening(slug, opened);
    const walk = judgeWalk(slug, opened, moves);
    for (const line of records(browserName, slug, { opened, isShown, opening, moves, walk, escaped, stillShown, after })) {
      console.log(line);
    }
    expect(isShown, `${slug}: VoiceOver's activation shows the sheet`).toBe(true);
    expect(opening.verdict, `${slug}: ${opening.reason}`).toBe('right');
    expect(walk.verdict, `${slug}: ${walk.reason}`).toBe('right');
    if (ESCAPE_CLOSES.includes(slug)) {
      expect(after.ok, `${slug}: Escape closed the sheet, count 1, focus on Change order: ${JSON.stringify(after)}`).toBe(true);
    } else {
      // The defect, with VoiceOver on: Escape as soon as the sheet is open
      // leaves it shown (read after the moves). The positive control, on
      // the same page: By distance, activated with VoiceOver's own command,
      // closes it.
      expect(stillShown, `${slug}: the sheet is still shown`).toBe(true);
      await control(page, slug, 'distance').focus();
      await waitUntilQuiet(page, 2000, 10000);
      await voiceOver.act();
      await expect(control(page, slug, 'distance')).toHaveCount(0);
    }
  });
}
