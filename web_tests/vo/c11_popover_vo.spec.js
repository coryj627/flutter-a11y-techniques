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
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import {
  FOCUS_MOVES, STATE, judgeButton, judgeOpening, judgeReturn, judgeWalk, newPhrases, records,
} from './c11_vo_walks.js';

const all = ['good-material', 'good-widgets', 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c11-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then reads VoiceOver's last phrase every 200 ms for `ms`
 * milliseconds and returns the new phrases (newPhrases in c11_vo_walks.js):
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

for (const slug of all) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    await page.goto(`/#/t/C11/${slug}`, { waitUntil: 'load' });
    await expect(control(page, slug, 'count')).toBeVisible();
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    // Difficulty, before it is activated: VoiceOver's cursor follows DOM focus.
    const button = await heardAfter(page, () => control(page, slug, 'open').focus(), 3000);
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act(), 6000);
    const isShown = await shown(page, slug);
    const focus = await focusOn(page, slug);
    const expanded = await control(page, slug, 'open').getAttribute('aria-expanded');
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
    const escaped = await heardAfter(page, () => voiceOver.press('Escape'), 3000);
    const after = await closed(page, slug, 1);
    // Judged in c11_vo_walks.js, each phrase alone, and logged with what was
    // heard, one record per transcript row.
    const onButton = judgeButton(slug, button);
    const opening = judgeOpening(slug, opened);
    const walk = judgeWalk(slug, opened, moves);
    const back = judgeReturn(slug, escaped);
    for (const line of records(browserName, slug, {
      button, onButton, opened, isShown, focus, expanded, opening, moves, walk, escaped, after, back,
    })) {
      console.log(line);
    }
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
  });
}
