// L4 on web for C17 Carousel: what VoiceOver on macOS says on Next slide,
// given DOM focus; what it says after its own activation (VO-Space) of it;
// and what a walk from there reads: one slide, as a group named by its
// title. The rows, their forms and the order in which each is held and
// printed are in c17_vo_walks.js (recordRow), tested on made-up phrases by
// web_tests/c17_carousel.spec.js and tool/test_voiceover_web_c17.py.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py C17`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ROWS, abortedRecord, commands, recordRow } from './c17_vo_walks.js';

const carousel = (page, slug) => page.locator(`[flt-semantics-identifier="c17-${slug}-carousel"]`);

/** The position, the slide in the page, the name of the element with DOM focus, and whether the button got the click VO-Space makes, in one browser call. */
const readState = (page, slug) => page.evaluate((id) => {
  const root = document.querySelector(`[flt-semantics-identifier="${id}-carousel"]`);
  const e = document.activeElement;
  const outside = !e || e === document.body || e.tagName === 'FLUTTER-VIEW';
  return {
    arrived: window.c17Clicked === true,
    position: document.querySelector(`[flt-semantics-identifier="${id}-position"]`).textContent.trim(),
    slide: [...root.querySelectorAll('[role="group"][aria-label]')].map((g) => g.getAttribute('aria-label')).join(' and '),
    focus: outside ? 'outside' : (e.getAttribute('aria-label') ?? e.textContent).trim(),
  };
}, `c17-${slug}`);

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C17/${slug}`, { waitUntil: 'load' });
    await expect(carousel(page, slug)).toHaveAttribute('aria-label', 'Recipes of the week');
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page and
    // VoiceOver's cursor on the heading above the example.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    await waitUntilQuiet(page, 2000, 10000);
    const command = commands(voiceOver);
    let from = null;
    const acts = {
      next: () => page.getByRole('button', { name: 'Next slide', exact: true }).focus(),
      step: async () => {
        await page.evaluate(() => {
          window.c17Clicked = false;
          window.addEventListener('click', () => { window.c17Clicked = true; }, { capture: true, once: true });
        });
        await command.activate();
      },
      walk: command.next,
      turn: async () => { from = (await readState(page, slug)).position; },
    };
    const states = {
      step: () => readState(page, slug),
      // Nothing was pressed, so nothing had to arrive.
      turn: async () => ({ ...(await readState(page, slug)), arrived: true, from }),
    };
    let before = await lastPhrase();
    const results = {};
    for (const key of Object.keys(ROWS[slug])) {
      const row = await recordRow({
        browser: browserName, slug, key, before, log, act: acts[key], read: lastPhrase,
        wait: (ms) => page.waitForTimeout(ms), ms: { step: 5000, turn: 5000, walk: 1200 }[key] ?? 3000, moves: key === 'walk' ? 16 : 1,
        readState: states[key] ?? null,
      });
      before = row.last;
      results[key] = row;
    }
    for (const [key, { verdict, reason }] of Object.entries(results)) {
      expect(verdict, `${slug}-${key}: ${reason}`).toBe('right');
    }
    log.done();
  });
}
