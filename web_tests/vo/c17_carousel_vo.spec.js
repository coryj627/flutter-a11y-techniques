// L4 on web for C17 Carousel: what VoiceOver on macOS says on Next slide,
// given DOM focus; what it says after its own activation (VO-Space) of it;
// and what a walk from there reads: one slide, as a group named by its
// title. The walk, its rows and their forms are in c17_vo_walks.js, run with
// stand-ins by tool/test_voiceover_web_c17.py.
//
// Needs Guidepup's setup and macOS automation permissions on the machine.
// Run through `python3 tool/voiceover_web.py C17`, which also writes the
// transcript.
import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { READ_EVERY_MS, activateBrowser, lastPhrase, waitUntilQuiet } from './vo_helpers.js';
import { keepAttempts } from './vo_attempts.js';
import { ALL, ROWS, SLIDES, abortedRecord, commands, focusBack, walk } from './c17_vo_walks.js';

const carousel = (page, slug) => page.locator(`[flt-semantics-identifier="c17-${slug}-carousel"]`);

/** The position, the slide in the page (its group's name, or a slide's name that is there and in no such group), the name of the element with DOM focus, and whether the button got the click VO-Space makes, in one browser call. */
const readState = (page, slug) => page.evaluate(([id, slides]) => {
  const root = document.querySelector(`[flt-semantics-identifier="${id}-carousel"]`);
  const e = document.activeElement;
  const groups = [...root.querySelectorAll('[role="group"][aria-label]')].map((g) => g.getAttribute('aria-label'));
  const loose = slides.filter((name) => !groups.includes(name) && root.outerHTML.includes(name));
  const outside = !e || e === document.body || e.tagName === 'FLUTTER-VIEW';
  return {
    arrived: window.c17Clicked === true,
    position: document.querySelector(`[flt-semantics-identifier="${id}-position"]`).textContent.trim(),
    slide: [...groups, ...loose.map((name) => `${name}, in no group`)].join(' and '),
    focus: outside ? 'outside' : (e.getAttribute('aria-label') ?? e.textContent).trim(),
  };
}, [`c17-${slug}`, SLIDES]);

// The longest walk may make 23 moves (MOVES). At five seconds each, what a
// row of I16's walks took, that is 115; the two rows before it, VoiceOver's
// start and the waits for quiet, ten seconds each at most, bring it near the
// config's 180. A right walk makes 7 to 20 moves, and four minutes hold it.
test.describe.configure({ timeout: 4 * 60 * 1000 });

const begin = keepAttempts(test, abortedRecord);

for (const slug of ALL) {
  test(`voiceover reads ${slug}`, async ({ page, voiceOver, browserName }) => {
    test.skip(browserName === 'webkit', 'measured in Chromium only');
    const log = begin(browserName, slug);
    await page.goto(`/#/t/C17/${slug}`, { waitUntil: 'load' });
    await expect(carousel(page, slug)).toHaveAttribute('aria-label', 'Recipes of the week');
    await activateBrowser(browserName);
    await page.bringToFront();
    // A real click, on inert text, puts keyboard focus in the page. Where
    // VoiceOver's cursor is after it is not known: the walk with no button
    // to give focus to starts from Back.
    await page.getByRole('heading', { name: 'Example', level: 2 }).click();
    if (!ROWS[slug].next) {
      await expect(await focusBack(page)).toBeFocused();
    }
    await waitUntilQuiet(page, 2000, 10000);
    const { activate, next, previous } = commands(voiceOver);
    const results = await walk({
      browser: browserName,
      slug,
      log,
      readPhrase: lastPhrase,
      wait: () => page.waitForTimeout(READ_EVERY_MS),
      focusNext: () => page.getByRole('button', { name: 'Next slide', exact: true }).focus(),
      arm: () => page.evaluate(() => {
        window.c17Clicked = false;
        window.addEventListener('click', () => { window.c17Clicked = true; }, { capture: true, once: true });
      }),
      activate,
      moveNext: next,
      movePrevious: previous,
      readState: () => readState(page, slug),
    });
    for (const [key, { verdict, reason }] of Object.entries(results)) {
      expect(verdict, `${slug}-${key}: ${reason}`).toBe('right');
    }
  });
}
