// L4 on web for C11 Popover: what VoiceOver on macOS says when the popover
// opens, with VoiceOver's own activation, where DOM focus goes, and what
// happens when a VoiceOver user presses Escape. Needs Guidepup's setup and
// macOS automation permissions on the machine. Run through
// `python3 tool/voiceover_web.py C11`, which also writes the transcript.
//
// Escape is not one of VoiceOver's commands (they start with Control and
// Option), so VoiceOver passes it to the page; it is pressed through the
// system here, as a person's is.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';

const all = ['good-material', 'good-widgets', 'bad-no-state', 'bad-tab-skips', 'bad-back-leaves'];
// The examples whose popover takes keyboard focus when it opens.
const focusMoves = all.filter((s) => s !== 'bad-tab-skips');

const control = (page, slug, part) => page.locator(`[flt-semantics-identifier="c11-${slug}-${part}"]`);

const tidy = (phrase) => phrase.replace(/\s+/g, ' ').trim();

/**
 * Runs `action`, then collects every new phrase VoiceOver is given for
 * `ms` milliseconds. The phrase from before the action is left out, so a
 * stale phrase cannot pass for one the action caused; every read throws if
 * VoiceOver cannot be read.
 */
async function heardAfter(page, action, ms = 4000) {
  const before = tidy(await lastPhrase());
  await action();
  const out = [];
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const now = tidy(await lastPhrase());
    if (now && now !== before && now !== out[out.length - 1]) out.push(now);
    await page.waitForTimeout(200);
  }
  return out;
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
    await control(page, slug, 'open').focus();
    await waitUntilQuiet(page, 2000, 10000);
    const opened = await heardAfter(page, () => voiceOver.act());
    const isShown = await shown(page, slug);
    const focus = await focusOn(page, slug);
    const expanded = await control(page, slug, 'open').getAttribute('aria-expanded');
    const escaped = await heardAfter(page, () => voiceOver.press('Escape'), 3000);
    const after = await closed(page, slug, 1);
    console.log(`C11VO ${browserName} ${slug} | opened: ${opened.join(' / ') || '(nothing new)'} [shown: ${isShown}; focus on ${focus}; aria-expanded ${expanded}] | Escape: ${escaped.join(' / ') || '(nothing new)'} [${after.ok ? 'closed' : 'not closed'}; ${after.count}; focus on ${after.focus}]`);
    expect(isShown, `${slug}: VoiceOver's activation shows the popover`).toBe(true);
    expect(opened.length, `${slug}: VoiceOver said something when the popover opened`).toBeGreaterThan(0);
    // Where DOM focus went, which VoiceOver's cursor follows.
    expect(focus, `${slug}: DOM focus once the popover opened`).toBe(focusMoves.includes(slug) ? 'close' : 'open');
    expect(expanded, `${slug}: aria-expanded with the popover shown`).toBe(slug === 'bad-no-state' ? null : 'true');
    // Escape from where VoiceOver is closes the popover in every example,
    // and puts focus back on Difficulty.
    expect(after.ok, `${slug}: Escape closed the popover, count 1, focus on Difficulty: ${JSON.stringify(after)}`).toBe(true);
  });
}
